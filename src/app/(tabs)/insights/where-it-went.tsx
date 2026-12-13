import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { IncomeSources } from '@/components/income-sources';
import { InsightCard, RankRow } from '@/components/insight-card';
import { PreviewFooter, useInsightsPreview } from '@/components/insights-preview';
import { Row, Section } from '@/components/list';
import { YearPager } from '@/components/year-pager';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { useMoney } from '@/hooks/use-money';
import { useToday } from '@/hooks/use-today';
import { parseDateKey } from '@/lib/dates';
import { monthsLabel, recentMonths, shownYear, spendingMonths, spendingYear, spendingYears } from '@/lib/insights';
import { roundsToZero, sharePercents } from '@/lib/money';
import { categoryTotals, groupTitle } from '@/lib/spending';
import type { SpendGroup } from '@/lib/types';
import { useStore } from '@/store';
import { layout, useColors } from '@/theme';

const GROUPS: SpendGroup[] = ['recurring', 'variable'];

/**
 * Every spending category for a year (or the preview's two months), a month
 * on average, by group, then what the year's income was made of. It opens on
 * the year the card was showing; swipe sideways for any other.
 */
export default function WhereItWentScreen() {
  const c = useColors();
  const money = useMoney();
  const today = useToday();
  const preview = useInsightsPreview();
  const params = useLocalSearchParams<{ year?: string }>();
  const spend = useStore((s) => s.spend);
  const spendCategories = useStore((s) => s.spendCategories);
  const now = parseDateKey(today);
  const data = { spend, spendCategories };
  const years = preview ? [] : spendingYears(data, today);
  const [picked, setPicked] = useState<number | null>(Number(params.year) || null);
  const year = shownYear(years, picked, now.y);
  const whole = (cents: number) => money(cents, { whole: true });
  const signed = (cents: number) => money(cents, { signed: true, whole: true });

  const months = preview ? recentMonths(today) : null;
  const sp = months ? spendingMonths(data, months) : spendingYear(data, year, today);
  const spBefore = months ? null : spendingYear(data, year - 1, today);
  // The year before needs spending of its own: with only income entered, everything would read as new.

  if (!sp || !sp.categories.length) {
    return (
      <Screen title="Where It Went">
        <Section footer={`Nothing spent in ${months ? monthsLabel(months) : year}${months || year === now.y ? ' yet' : ''}.`}>
          <Row title="Open Spending" titleColor="tint" chevron={false} onPress={() => router.navigate('/spending')} />
        </Section>
        <PreviewFooter />
      </Screen>
    );
  }

  const openCategory = (id: string) => router.push({ pathname: '/insights/category', params: { id } });

  // One year's lists: what was spent by group, how it's figured, then what came in.
  const page = (y: number) => {
    const cur = y === year ? sp : spendingYear(data, y, today);
    if (!cur || !cur.categories.length) return null;
    const prev = months ? null : y === year ? spBefore : spendingYear(data, y - 1, today);
    // The year before needs spending of its own: with only income entered, everything would read as new.
    const compares = !!prev?.categories.length && cur.months >= 2 && prev.months >= 2;
    const before = new Map(prev?.categories.map((x) => [x.category.id, x.monthly]) ?? []);
    const said = months ? `in ${monthsLabel(months)}` : y === now.y ? 'this year' : `in ${y}`;
    const top = cur.categories[0]?.share ?? 0;
    const counted = cur.months === 1 ? 'one month' : `${cur.months} months`;
    // Whole percents that add up to exactly 100%, for the categories and for the groups.
    const each = sharePercents(cur.categories.map((x) => x.share));
    const shares = new Map(cur.categories.map((x, i) => [x.category.id, each[i]]));
    const groupShares = sharePercents(
      GROUPS.map((g) => cur.categories.filter((x) => x.category.group === g).reduce((sum, x) => sum + x.share, 0)),
    );
    return (
      <>
        {GROUPS.map((group, g) => {
          const list = cur.categories.filter((x) => x.category.group === group);
          if (!list.length) return null;
          const total = list.reduce((sum, x) => sum + x.total, 0);
          return (
            <InsightCard
              key={group}
              label={groupTitle(group)}
              sentence={`${whole(Math.round(total / cur.months))} a month ${said}, ${groupShares[g]} of your spending.`}>
              {list.map((x) => {
                const change = compares ? x.monthly - (before.get(x.category.id) ?? 0) : null;
                // Under 50 cents either way shows as $0, so it's the same: no sign, no color.
                const same = change != null && roundsToZero(change);
                return (
                  <RankRow
                    key={x.category.id}
                    title={x.category.name}
                    value={`${whole(x.monthly)}/mo`}
                    share={x.share / top}
                    color={c.bar}
                    note={change == null ? shares.get(x.category.id) : same ? `Same as ${y - 1}` : `${signed(change)} vs ${y - 1}`}
                    noteColor={change == null || same ? 'secondary' : change > 0 ? 'down' : 'up'}
                    onPress={preview ? undefined : () => openCategory(x.category.id)}
                  />
                );
              })}
            </InsightCard>
          );
        })}
        <Text variant="footnote" color="secondary" style={styles.footer}>
          {`Amounts are a month, on average over ${counted}.${preview ? '' : ' Tap one to see it month by month.'}`}
          {compares
            ? ` Under each is how much more or less that is a month than in ${y - 1}.`
            : ' Next to each bar is its share of your spending.'}
          {!preview && years.length > 1 ? ' Swipe sideways for other years.' : ''}
        </Text>
        {preview ? null : (
          <IncomeSources
            totals={categoryTotals(data, y, ['income'])}
            when={y === now.y ? 'this year' : `in ${y}`}
            money={money}
          />
        )}
      </>
    );
  };

  return (
    <Screen title="Where It Went">
      <YearPager years={years} value={year} onChange={setPicked} render={page} bleed={0} dots="top" style={styles.pager} />
      <PreviewFooter />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pager: {
    marginTop: 12,
  },
  footer: {
    marginHorizontal: layout.margin,
    marginTop: 8,
  },
});
