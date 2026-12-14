import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarChart } from '@/components/bar-chart';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LineChart } from '@/components/line-chart';
import { Sparkline } from '@/components/sparkline';
import { StackedBars, useCategoryColors } from '@/components/stacked-bars';
import { Text } from '@/components/text';
import { TrendChart, TrendKey } from '@/components/trend-chart';
import { GLANCE_SIZE, GlanceWidget } from '@/components/widget-preview';
import { currentMonthKey, formatMonth, MONTHS_SHORT, parseDateKey, shiftMonth, todayKey } from '@/lib/dates';
import { haptics } from '@/lib/haptics';
import { formatMoney, formatPercent } from '@/lib/money';
import { buildSeries, seriesChange, sliceSeries, summarizeAccounts, totalsOf, updatesByAccount } from '@/lib/networth';
import { monthTotals } from '@/lib/spending';
import { distribution, spentSoFar } from '@/lib/trends';
import { DEVICE, HAS_CLOUD_SYNC, HAS_WIDGETS } from '@/lib/platform';
import { widgetSnapshot } from '@/lib/widgets';
import { sampleData } from '@/store/sample';
import { setSections, useSections } from '@/store/sections';
import { previewData } from '@/store/widgets';
import { layout, useColors, type Colors } from '@/theme';

/** Net Worth, Spending, Pro, Widgets (iPhone only), then the choice. */
const PAGES = HAS_WIDGETS ? 5 : 4;

/**
 * Shown on a fresh install, over the tabs: four pages that show what
 * Plainworth does, drawn with the app's own charts and its sample numbers,
 * then which parts to use, then a word about the example it opens with.
 * Only the last button marks it answered, so closing the app first starts it
 * again. The pick is saved on Continue, so the tabs underneath are already
 * right when this fades away.
 */
export function Welcome({
  start = 0,
  picked = false,
  exploring = false,
}: {
  start?: number;
  picked?: boolean;
  exploring?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [fade] = useState(() => new Animated.Value(1));
  const [height, setHeight] = useState(0);
  const [page, setPage] = useState(start);
  const [networth, setNetworth] = useState(picked);
  const [spending, setSpending] = useState(picked);
  const [explore, setExplore] = useState(exploring);
  const ex = useExample();
  const catColors = useCategoryColors();
  const inner = width - layout.margin * 2;
  // Smaller iPhones get shorter charts on the Pro page so all three fit.
  const small = height > 0 && height < 620;
  const proChart = small ? 40 : 84;

  const goTo = (p: number) => {
    pager.current?.scrollTo({ x: p * width, animated: true });
    setPage(p);
  };
  const toggle = (which: 'networth' | 'spending') => {
    haptics.selection();
    if (which === 'networth') setNetworth((v) => !v);
    else setSpending((v) => !v);
  };
  const choose = () => {
    haptics.selection();
    setSections({ networth, spending });
    setExplore(true);
  };
  const finish = () => {
    haptics.success();
    Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }).start(() =>
      setSections({ asked: true }),
    );
  };

  const pageStyle = { width, height };
  const last = page === PAGES - 1;

  return (
    <Animated.View
      style={[
        styles.root,
        { backgroundColor: c.background, paddingTop: insets.top, paddingBottom: insets.bottom + 8, opacity: fade },
      ]}>
      {explore ? (
        <Explore c={c} spendingOnly={spending && !networth} />
      ) : (
        <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
          {height > 0 ? (
            <ScrollView
              ref={pager}
              horizontal
              pagingEnabled
              contentOffset={{ x: start * width, y: 0 }}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
              {/* 1 · Net Worth */}
              <View style={[styles.page, pageStyle]}>
                <View style={styles.visual} pointerEvents="none">
                  <Glimpse c={c}>
                    <Text variant="subheadline" color="secondary" weight="500">
                      Net Worth
                    </Text>
                    <Text variant="largeTitle" rounded tabular style={styles.hero}>
                      {ex.money(ex.net)}
                    </Text>
                    <Text variant="subheadline" color="up" weight="600" tabular>
                      {ex.money(ex.yearChange, { signed: true })} ({formatPercent(Math.abs(ex.yearRatio))})
                      <Text variant="subheadline" color="secondary">
                        {' '}Past Year
                      </Text>
                    </Text>
                    <View style={styles.bleed}>
                      <LineChart points={ex.yearPoints} color={c.up} height={150} grid axis formatTicks={ex.ticks} />
                    </View>
                    {ex.rows.map((r, i) => (
                      <View key={r.name} style={[styles.row, i > 0 && { borderTopColor: c.separator, borderTopWidth: StyleSheet.hairlineWidth }]}>
                        <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                          {r.name}
                        </Text>
                        <Sparkline points={r.points} color={r.debt ? c.down : c.up} width={56} />
                        <Text variant="body" tabular style={styles.rowValue} color={r.debt ? 'down' : 'text'}>
                          {r.debt ? `−${ex.money(r.value)}` : ex.money(r.value)}
                        </Text>
                      </View>
                    ))}
                  </Glimpse>
                </View>
                <Caption title="Better than a spreadsheet" text="Type in your balances and see your whole net worth, made for it. Free, private, no bank login." />
              </View>

              {/* 2 · Spending */}
              <View style={[styles.page, pageStyle]}>
                <View style={styles.visual} pointerEvents="none">
                  <Glimpse c={c}>
                    <Text variant="subheadline" color="secondary" weight="500">
                      {ex.monthName}
                    </Text>
                    <View style={styles.pair}>
                      <View>
                        <Text variant="footnote" color="secondary">
                          Earned
                        </Text>
                        <Text variant="title1" rounded tabular>
                          {ex.money(ex.earned)}
                        </Text>
                      </View>
                      <View>
                        <Text variant="footnote" color="secondary">
                          Spent
                        </Text>
                        <Text variant="title1" rounded tabular>
                          {ex.money(ex.spent)}
                        </Text>
                      </View>
                    </View>
                    <Text variant="subheadline" color="up" weight="600" tabular>
                      Saved {ex.money(ex.saved)} ({formatPercent(ex.savedShare)})
                    </Text>
                    <View style={styles.chartGap}>
                      <BarChart bars={ex.bars} height={140} formatTick={ex.tick} />
                    </View>
                    {ex.categories.map((r, i) => (
                      <View key={r.name} style={[styles.row, i > 0 && { borderTopColor: c.separator, borderTopWidth: StyleSheet.hairlineWidth }]}>
                        <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                          {r.name}
                        </Text>
                        <Text variant="body" tabular style={styles.rowValue}>
                          {ex.money(r.value)}
                        </Text>
                      </View>
                    ))}
                  </Glimpse>
                </View>
                <Caption title="See where it went" text="What you earn and spend, every month. Also free." />
              </View>

              {/* 3 · Pro: two Net Worth charts and one Spending chart from Insights */}
              <View style={[styles.page, pageStyle]}>
                <View style={styles.visual} pointerEvents="none">
                  <Glimpse c={c} tight small={small}>
                    <Text variant="footnote" color="secondary" weight="600">
                      Where You’re Headed
                    </Text>
                    <Text variant="headline">$1M by {ex.reachYear}</Text>
                    <View style={{ marginTop: 6 }}>
                      <TrendChart
                        count={ex.headed.count}
                        height={proChart}
                        series={[
                          { values: ex.headed.past, color: c.up },
                          { values: ex.headed.ahead, color: c.up, dashed: true, endDot: true },
                          { values: ex.headed.goal, color: c.warning, dashed: true },
                        ]}
                        labels={ex.headed.labels}
                      />
                    </View>
                  </Glimpse>
                  <Glimpse c={c} tight small={small}>
                    <Text variant="footnote" color="secondary" weight="600">
                      Distribution Over Time
                    </Text>
                    <Text variant="headline">{ex.money(ex.net)} across {ex.dist.categories.length} categories</Text>
                    <View style={{ marginTop: 8 }}>
                      <StackedBars
                        values={ex.dist.values}
                        colors={catColors}
                        labels={ex.dist.labels}
                        selected={ex.dist.values.length - 1}
                        below={ex.dist.debts}
                        height={proChart}
                      />
                    </View>
                  </Glimpse>
                  <Glimpse c={c} tight small={small}>
                    <Text variant="footnote" color="secondary" weight="600">
                      Spending: This Year vs Last Year
                    </Text>
                    <Text variant="headline">{ex.yearsLine}</Text>
                    <TrendKey
                      items={[
                        { label: `${ex.thisYear}, added up`, color: c.bar },
                        { label: `${ex.thisYear - 1}, added up`, color: c.tertiary },
                      ]}
                    />
                    <TrendChart
                      count={12}
                      height={proChart}
                      series={[
                        { values: ex.lastYearSoFar, color: c.tertiary },
                        { values: ex.thisYearSoFar, color: c.bar, endDot: true },
                      ]}
                      labels={MONTH_LABELS}
                    />
                  </Glimpse>
                </View>
                <Caption title="Go further with Pro" text="See where you’re headed, what you own and how your spending is trending." />
              </View>

              {/* 4 · Widgets */}
              {HAS_WIDGETS ? (
                <View style={[styles.page, pageStyle]}>
                  <View style={[styles.visual, { alignItems: 'center' }]} pointerEvents="none">
                    <GlanceWidget snap={ex.widget} width={Math.min(inner - 16, GLANCE_SIZE.width, (height - 190) * (GLANCE_SIZE.width / GLANCE_SIZE.height))} />
                  </View>
                  <Caption title="On your Home Screen" text="Pro widgets show your net worth, spending and goal without opening the app." />
                </View>
              ) : null}

              {/* 5 · Choose */}
              <View style={[styles.page, pageStyle]}>
                <View style={styles.visual}>
                  <Text variant="title1" align="center">
                    What do you want to track?
                  </Text>
                  <Text variant="body" color="secondary" align="center" style={{ marginTop: 6, marginBottom: 22 }}>
                    Tap one or both.
                  </Text>
                  <Choice c={c} title="Net Worth" text="Accounts, debts and where you’re headed" on={networth} onPress={() => toggle('networth')}>
                    <View style={styles.choiceChart}>
                      <LineChart points={ex.yearPoints} color={c.up} height={70} />
                    </View>
                  </Choice>
                  <Choice c={c} title="Spending" text="What you earn, spend and save each month" on={spending} onPress={() => toggle('spending')}>
                    <BarChart bars={ex.bars.map((b) => ({ ...b, label: '' }))} height={70} />
                  </Choice>
                  <Text variant="footnote" color="secondary" align="center" style={{ marginTop: 4 }}>
                    You can change this anytime in Settings.
                  </Text>
                </View>
              </View>
            </ScrollView>
          ) : null}
        </View>
      )}

      {explore ? null : (
        <View style={styles.dots}>
          {Array.from({ length: PAGES }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i === page ? c.text : c.tertiary }]} />
          ))}
        </View>
      )}
      {explore ? (
        <Button title="Explore the Example" onPress={finish} style={styles.button} />
      ) : last ? (
        <Button title="Continue" onPress={choose} disabled={!networth && !spending} style={styles.button} />
      ) : (
        <Button title="Next" onPress={() => goTo(page + 1)} style={styles.button} />
      )}
    </Animated.View>
  );
}

/**
 * The first-open pages over the whole app until they're answered, the same
 * way the lock screen covers it, so they fade straight into the tabs.
 */
export function FirstOpen() {
  const asked = useSections().asked;
  if (asked) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 999 }]}>
      <Welcome />
    </View>
  );
}

const MONTH_LABELS = [0, 3, 6, 9].map((i) => ({ index: i, text: MONTHS_SHORT[i] }));

/** The step between the choice and the app: what the example is and how it goes away. */
function Explore({ c, spendingOnly }: { c: Colors; spendingOnly: boolean }) {
  const lines: { icon: Parameters<typeof Icon>[0]['name']; title: string; text: string }[] = [
    {
      icon: 'hand.tap',
      title: 'Look around',
      text: 'Scroll, drag across the charts and open Insights to see how it all works.',
    },
    {
      icon: 'plus.circle',
      title: spendingOnly ? 'Add your first month' : 'Add your first account',
      text: 'The example steps aside as soon as your own numbers go in.',
    },
    {
      icon: 'lock.fill',
      title: `Stays on your ${DEVICE}`,
      text: HAS_CLOUD_SYNC
        ? `No bank login and no sign-up. Nothing leaves your ${DEVICE} unless you turn on iCloud sync.`
        : `No bank login and no sign-up. Nothing leaves your ${DEVICE}.`,
    },
  ];
  return (
    <View style={styles.explore}>
      <View style={[styles.badge, { backgroundColor: c.tint }]}>
        <Text variant="footnote" weight="700" color="#FFFFFF">
          SAMPLE
        </Text>
      </View>
      <Text variant="title1" align="center" style={{ marginTop: 16 }}>
        Here’s an example to explore
      </Text>
      <Text variant="body" color="secondary" align="center" style={{ marginTop: 8, marginBottom: 28 }}>
        Plainworth opens filled with made-up numbers, so you can see how it works before adding yours.
      </Text>
      {lines.map((l) => (
        <View key={l.title} style={styles.exploreRow}>
          <Icon name={l.icon} size={26} color={c.tint} />
          <View style={{ flex: 1 }}>
            <Text variant="headline">{l.title}</Text>
            <Text variant="subheadline" color="secondary" style={{ marginTop: 2 }}>
              {l.text}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A piece of the app, framed like a card. */
function Glimpse({ c, tight, small, children }: { c: Colors; tight?: boolean; small?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.glimpse, tight && styles.tight, small && styles.smaller, { backgroundColor: c.card }]}>{children}</View>
  );
}

function Caption({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.caption}>
      <Text variant="title1" align="center">
        {title}
      </Text>
      <Text variant="body" color="secondary" align="center" style={{ marginTop: 6 }}>
        {text}
      </Text>
    </View>
  );
}

function Choice({
  c,
  title,
  text,
  on,
  onPress,
  children,
}: {
  c: Colors;
  title: string;
  text: string;
  on: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.choice,
        { backgroundColor: c.card, borderColor: on ? c.tint : c.card },
        pressed && { opacity: 0.8 },
      ]}>
      <View style={styles.choiceTop}>
        <View style={{ flex: 1 }}>
          <Text variant="headline">{title}</Text>
          <Text variant="subheadline" color="secondary" style={{ marginTop: 2 }}>
            {text}
          </Text>
        </View>
        {on ? (
          <View style={[styles.tick, { backgroundColor: c.tint, borderColor: c.tint }]}>
            <Icon name="checkmark" size={13} weight="bold" color="#FFFFFF" />
          </View>
        ) : (
          <View style={[styles.tick, { borderColor: c.tertiary }]} />
        )}
      </View>
      <View style={{ opacity: on ? 1 : 0.45 }} pointerEvents="none">
        {children}
      </View>
    </Pressable>
  );
}

/** The sample's numbers, worked out once, for the pages above. */
function useExample() {
  return useMemo(() => {
    const data = sampleData();
    const currency = 'USD';
    const money = (cents: number, opts: { signed?: boolean } = {}) => formatMoney(cents, currency, { whole: true, ...opts });
    const compact = (cents: number) => formatMoney(cents, currency, { whole: true, compact: true });
    const today = todayKey();

    const summaries = summarizeAccounts(data.accounts, data.snapshots, data.nwCategories);
    const net = totalsOf(summaries.values()).net;
    const series = buildSeries(data.snapshots, data.accounts, data.nwCategories, { signed: true });
    const yearPoints = sliceSeries(series, '1Y', today, { toToday: false });
    const year = seriesChange(yearPoints);
    const perAccount = updatesByAccount(data.snapshots);
    const open = [...summaries.values()].filter((s) => !s.account.closed && s.balance > 0);
    const assets = open
      .filter((s) => s.kind === 'asset')
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 2);
    const debt = open.filter((s) => s.kind === 'liability').sort((a, b) => b.balance - a.balance)[0];
    const rows = [...assets, ...(debt ? [debt] : [])].map((s) => ({
      name: s.account.name,
      value: s.balance,
      debt: s.kind === 'liability',
      points: sliceSeries(perAccount.get(s.account.id) ?? [], '1Y', today, { toToday: false }),
    }));
    const ticks = (values: number[]) => values.map(compact);

    // Spending: the last full month, and the twelve months up to it, earned
    // behind spent like the Spending page.
    const cats = new Map(data.spendCategories.map((s) => [s.id, s]));
    const lastMonth = shiftMonth(currentMonthKey(), -1);
    const months = Array.from({ length: 12 }, (_, i) => shiftMonth(lastMonth, i - 11));
    const totals = months.map((k) => monthTotals(data.spend[k], cats));
    const latest = totals[totals.length - 1];
    const bars = totals.map((t, i) => ({
      value: t.expenses,
      total: t.income > 0 ? t.income : undefined,
      label: formatMonth(months[i]).slice(0, 1),
    }));
    const categories = Object.entries(data.spend[lastMonth] ?? {})
      .map(([id, value]) => ({ cat: cats.get(id), value }))
      .filter((r) => r.cat && r.cat.group !== 'income' && r.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)
      .map((r) => ({ name: r.cat!.name, value: r.value }));

    // Where You're Headed: two years back, then about 7% a year plus a
    // steady monthly pace until $1M.
    const goal = 1_000_000_00;
    const pace = Math.max(year.delta / 12, 1_000_00) * 0.5;
    const ahead: number[] = [net];
    while (ahead[ahead.length - 1] < goal && ahead.length < 12 * 40) {
      ahead.push(ahead[ahead.length - 1] * (1 + 0.07 / 12) + pace);
    }
    const back = sliceSeries(series, '2Y', today, { toToday: false });
    const past = Array.from({ length: 9 }, (_, i) => back[Math.round((i * (back.length - 1)) / 8)]?.value ?? net);
    past[past.length - 1] = net;
    const aheadQ = ahead.filter((_, i) => i % 3 === 0 && i > 0);
    aheadQ.push(goal);
    const count = past.length + aheadQ.length;
    const reachYear = new Date().getFullYear() + Math.ceil(ahead.length / 12);
    const headed = {
      count,
      past: [...past, ...Array<null>(aheadQ.length).fill(null)],
      ahead: [...Array<null>(past.length - 1).fill(null), net, ...aheadQ],
      goal: Array<number>(count).fill(goal),
      labels: [
        { index: past.length - 1, text: 'Today' },
        { index: count - 1, text: String(reachYear) },
      ],
    };

    // Distribution Over Time: the last six months.
    const d = distribution(data, today, 'month', 6);
    const dist = {
      values: d.values,
      debts: d.debts,
      categories: d.categories,
      labels: d.periods.map((p) => MONTHS_SHORT[p.month - 1]),
    };

    // Spending, this year against last, added up month by month.
    const thisYear = parseDateKey(today).y;
    const thisYearSoFar = spentSoFar(data, thisYear, today);
    const lastYearSoFar = spentSoFar(data, thisYear - 1, today);
    let at = -1;
    thisYearSoFar.forEach((v, i) => {
      if (v != null) at = i;
    });
    const diff = at >= 0 && lastYearSoFar[at] != null ? thisYearSoFar[at]! - lastYearSoFar[at]! : 0;
    const yearsLine =
      at < 0 || Math.abs(diff) < 100_00
        ? 'About the same as last year'
        : `${money(Math.abs(diff))} ${diff < 0 ? 'less' : 'more'} than last year`;

    const preview = previewData();
    const widget = widgetSnapshot({ ...preview, settings: { ...preview.settings, currency } }, today, false);

    return {
      money,
      net,
      yearPoints,
      yearChange: year.delta,
      yearRatio: year.ratio,
      rows,
      ticks,
      tick: compact,
      monthName: formatMonth(lastMonth, { year: false }),
      spent: latest.expenses,
      earned: latest.income,
      saved: Math.max(latest.net, 0),
      savedShare: latest.income > 0 ? Math.max(latest.net, 0) / latest.income : 0,
      bars,
      categories,
      reachYear,
      headed,
      dist,
      thisYear,
      thisYearSoFar,
      lastYearSoFar,
      yearsLine,
      widget,
    };
  }, []);
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { paddingHorizontal: layout.margin },
  visual: { flex: 1, justifyContent: 'center' },
  glimpse: { borderRadius: 24, padding: 18, overflow: 'hidden' },
  tight: { padding: 14, borderRadius: 20, marginBottom: 10 },
  smaller: { paddingVertical: 10, marginBottom: 8 },
  hero: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  pair: { flexDirection: 'row', gap: 28, marginTop: 6, marginBottom: 4 },
  bleed: { marginTop: 10, marginHorizontal: -18 },
  chartGap: { marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  rowValue: { minWidth: 90, textAlign: 'right' },
  caption: { paddingTop: 16, paddingBottom: 8, paddingHorizontal: 8 },
  choice: { borderRadius: 20, borderWidth: 2, padding: 16, marginBottom: 12 },
  choiceTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  choiceChart: { marginHorizontal: -16 },
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  explore: { flex: 1, justifyContent: 'center', paddingHorizontal: layout.margin + 8 },
  badge: { alignSelf: 'center', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  exploreRow: { flexDirection: 'row', gap: 16, alignItems: 'flex-start', marginBottom: 22 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 14 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  button: { height: 52, borderRadius: 26 },
});
