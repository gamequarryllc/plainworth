import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet } from "react-native";

import { AccountRow } from "@/components/account-row";
import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import type { HeaderItem, MenuItem } from "@/components/header-actions";
import { Row, Section } from "@/components/list";
import { SampleBanner, SampleData, startNetWorth, useNetWorthSample } from "@/components/sample";
import { Screen } from "@/components/screen";
import { moreButton, useTabButtons } from "@/components/tab-buttons";
import { TrendHeader } from "@/components/trend-header";
import { useMoney } from "@/hooks/use-money";
import {
  monthlyInterest,
  PAYOFF_ORDERS,
  payFirst,
  sortDebts,
} from "@/lib/debts";
import { haptics } from "@/lib/haptics";
import { liveCurrencySupported } from "@/lib/metals";
import { STORE_SHOTS } from "@/lib/store-shots";
import { pageTitle } from "@/lib/name";
import {
  buildSeries,
  updatesByAccount,
  summarizeAccounts,
  totalsOf,
} from "@/lib/networth";
import { NW_SORTS, DEFAULT_NW_SORT, sortAccounts } from "@/lib/sort";
import type { CategoryKind } from "@/lib/types";
import { useStore } from "@/store";
import { refreshSpotPrices } from "@/store/spot";

const KINDS: { kind: CategoryKind; title: string }[] = [
  { kind: "asset", title: "Assets" },
  { kind: "liability", title: "Liabilities" },
];

/**
 * Before the first account is added, the page shows itself filled in with
 * made-up sample data, so it's clear what it becomes. The sample goes away
 * with the first real account, or when it's hidden.
 */
export default function NetWorthTab() {
  const sample = useNetWorthSample();
  return sample ? (
    <SampleData start={startNetWorth}>
      <NetWorthScreen sample />
    </SampleData>
  ) : (
    <NetWorthScreen />
  );
}

function NetWorthScreen({ sample }: { sample?: boolean }) {
  const money = useMoney();
  const tabs = useTabButtons();
  const accounts = useStore((s) => s.accounts);
  const snapshots = useStore((s) => s.snapshots);
  const categories = useStore((s) => s.nwCategories);
  const currency = useStore((s) => s.settings.currency);
  const payoffOrder = useStore((s) => s.settings.payoffOrder);
  const sort = useStore((s) => s.settings.nwSort) ?? DEFAULT_NW_SORT;
  const name = useStore((s) => s.settings.name);
  // The made-up sample isn't anyone's: it never goes under a person's or a profile's name.
  // The big title above the chart: "Alex’s Net Worth" with a name set, else "Net Worth".
  const title = pageTitle("Net Worth", sample ? undefined : name);
  const updateSettings = useStore((s) => s.updateSettings);
  // App Store screenshot builds: plainworth:///?shot=debts opens at the debts.
  const shot = useLocalSearchParams<{ shot?: string }>().shot;
  const shotDebts = STORE_SHOTS && shot === "debts";

  const summaries = summarizeAccounts(accounts, snapshots, categories);
  const totals = totalsOf(summaries.values());
  const series = buildSeries(snapshots, accounts, categories, { signed: true });
  const perAccount = updatesByAccount(snapshots);
  const open = sortAccounts(
    accounts.filter((a) => !a.closed).map((a) => summaries.get(a.id)!),
    sort,
  );
  const closedCount = accounts.length - open.length;
  // A payoff order puts debts in the order to pay them; with it off they follow Sort By.
  const liabilities = open.filter((s) => s.kind === "liability");
  const debts =
    payoffOrder === "off" ? liabilities : sortDebts(liabilities, payoffOrder);
  const target = payFirst(debts, payoffOrder);
  const interest = debts.reduce(
    (sum, s) => sum + monthlyInterest(s.balance, s.account.apr),
    0,
  );
  // Pull down for fresh metal prices.
  const hasLive =
    liveCurrencySupported(currency) && open.some((s) => !!s.account.metal);

  const openAccount = (id: string) =>
    router.push({ pathname: "/account/[id]", params: { id } });

  // View options live in a menu at the top, so the page itself is just the accounts.
  const menu: MenuItem[] = [
    {
      label: "Sort By",
      icon: "arrow.up.arrow.down",
      items: NW_SORTS.map((o) => ({
        label: o.title,
        subtitle: o.detail,
        isOn: o.key === sort,
        onPress: () => {
          haptics.selection();
          updateSettings({ nwSort: o.key });
        },
      })),
    },
  ];
  if (debts.some((s) => s.balance > 0)) {
    menu.push({
      label: "Payoff Order",
      icon: "list.number",
      items: PAYOFF_ORDERS.map((o) => ({
        label: o.title,
        subtitle: o.detail,
        isOn: o.key === payoffOrder,
        onPress: () => {
          haptics.selection();
          updateSettings({ payoffOrder: o.key });
        },
      })),
    });
  }
  menu.push({
    inline: true,
    items: [
      {
        label: "Share Net Worth",
        icon: "square.and.arrow.up",
        onPress: () => router.push("/share"),
      },
    ],
  });

  const addButton: HeaderItem = {
    label: "Add Account",
    icon: "plus",
    onPress: () => router.push("/account-form"),
  };
  const right: HeaderItem[] = [
    {
      label: "Update Balances",
      icon: "square.and.pencil",
      onPress: () => router.push("/update-all"),
    },
    addButton,
    moreButton(tabs.menu, menu),
  ];

  if (accounts.length === 0) {
    return (
      <Screen large left={tabs.left} right={[addButton, moreButton(tabs.menu)]}>
        <EmptyState
          icon="chart.line.uptrend.xyaxis"
          title="Track your net worth"
          message="Add your accounts, investments, property and debts. Update a balance whenever it changes and watch the total move."
        >
          <Button
            title="Add an Account"
            icon="plus"
            onPress={() => router.push("/account-form")}
          />
        </EmptyState>
      </Screen>
    );
  }


  /** Under the debts: where extra money should go, and what interest costs each month. */
  const debtNotes: string[] = [];
  if (target)
    debtNotes.push(
      `Put anything beyond the minimum payments toward ${target.account.name} first.`,
    );
  else if (
    payoffOrder === "avalanche" &&
    !debts.some((s) => s.account.apr != null)
  ) {
    debtNotes.push(
      "Add each debt’s interest rate (tap it, then Edit Account) to sort by it.",
    );
  }
  if (interest > 0)
    debtNotes.push(
      `About ${money(interest, { whole: true })} a month goes to interest.`,
    );

  const accountSections = KINDS.map(({ kind, title }) => {
    const items =
      kind === "liability" ? debts : open.filter((s) => s.kind === kind);
    if (items.length === 0) return null;
    return (
      <Section
        key={kind}
        header={title}
        footer={
          kind === "liability" && debtNotes.length
            ? debtNotes.join(" ")
            : undefined
        }
        cards
        sticky
        style={styles.listSection}
      >
        {items.map((s) => (
          <AccountRow
            key={s.account.id}
            summary={s}
            series={perAccount.get(s.account.id)}
            tag={s === target ? "Pay first" : undefined}
            onPress={() => openAccount(s.account.id)}
          />
        ))}
      </Section>
    );
  });

  return (
    <Screen
      large
      collapse
      left={tabs.left}
      right={sample ? [addButton, moreButton(tabs.menu)] : right}
      atEnd={shotDebts}
      onRefresh={
        hasLive && !sample
          ? () => refreshSpotPrices({ force: true })
          : undefined
      }
    >
      {sample ? (
        <SampleBanner
          action="Add an Account"
          icon="plus"
          onAction={startNetWorth}
        />
      ) : null}
      <>
        <TrendHeader title={title} current={totals.net} series={series} hideChange />

        {accountSections}
      </>

      {closedCount > 0 ? (
        <Section cards style={styles.listSection}>
          <Row
            title="Closed Accounts"
            value={String(closedCount)}
            onPress={() => router.push("/closed")}
          />
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  listSection: {
    marginTop: 18,
  },
});
