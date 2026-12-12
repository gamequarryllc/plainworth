import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarChart } from '@/components/bar-chart';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LineChart } from '@/components/line-chart';
import { Sparkline } from '@/components/sparkline';
import { Text } from '@/components/text';
import { TrendChart } from '@/components/trend-chart';
import { currentMonthKey, formatMonth, shiftMonth, todayKey } from '@/lib/dates';
import { haptics } from '@/lib/haptics';
import { formatMoney, formatPercent } from '@/lib/money';
import { buildSeries, seriesChange, sliceSeries, summarizeAccounts, totalsOf, updatesByAccount } from '@/lib/networth';
import { monthTotals } from '@/lib/spending';
import { sampleData } from '@/store/sample';
import { setSections } from '@/store/sections';
import { layout, useColors, type Colors } from '@/theme';

const PAGES = 4;

/**
 * Shown on a fresh install, in place of the tabs: three pages that show what
 * Plainworth does, drawn with the app's own charts and its sample numbers,
 * then which parts to use. Drawn in place of the tabs so it's the first thing
 * seen and can't be swiped away. Only Continue marks it answered, so closing
 * the app first starts it again.
 */
export function Welcome({ start = 0, picked = false }: { start?: number; picked?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [height, setHeight] = useState(0);
  const [page, setPage] = useState(start);
  const [networth, setNetworth] = useState(picked);
  const [spending, setSpending] = useState(picked);
  const ex = useExample();

  const goTo = (p: number) => {
    pager.current?.scrollTo({ x: p * width, animated: true });
    setPage(p);
  };
  const toggle = (which: 'networth' | 'spending') => {
    haptics.selection();
    if (which === 'networth') setNetworth((v) => !v);
    else setSpending((v) => !v);
  };
  const finish = () => {
    haptics.success();
    setSections({ networth, spending, asked: true });
  };

  const pageStyle = { width, height };
  const last = page === PAGES - 1;
  const widgetWidth = (width - layout.margin * 2 - 12) / 2 - 28;

  return (
    <View style={[styles.root, { backgroundColor: c.background, paddingTop: insets.top, paddingBottom: insets.bottom + 8 }]}>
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
              <Caption title="Your whole net worth" text="Every account and debt in one number. Free, private, no bank login." />
            </View>

            {/* 2 · Spending */}
            <View style={[styles.page, pageStyle]}>
              <View style={styles.visual} pointerEvents="none">
                <Glimpse c={c}>
                  <Text variant="subheadline" color="secondary" weight="500">
                    Spent in {ex.monthName}
                  </Text>
                  <Text variant="largeTitle" rounded tabular style={styles.hero}>
                    {ex.money(ex.spent)}
                  </Text>
                  <Text variant="subheadline" color="up" weight="600" tabular>
                    Saved {ex.money(ex.saved)}
                    <Text variant="subheadline" color="secondary">
                      {' '}of {ex.money(ex.earned)} earned
                    </Text>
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
              <Caption title="See where it went" text="Every month, by category. Also free." />
            </View>

            {/* 3 · Pro */}
            <View style={[styles.page, pageStyle]}>
              <View style={styles.visual} pointerEvents="none">
                <Glimpse c={c}>
                  <Text variant="subheadline" color="secondary" weight="500">
                    Where You’re Headed
                  </Text>
                  <Text variant="title2" style={{ marginTop: 2 }}>
                    $1M by {ex.reachYear}
                  </Text>
                  <View style={styles.chartGap}>
                    <TrendChart
                      count={ex.headed.count}
                      height={130}
                      series={[
                        { values: ex.headed.past, color: c.up },
                        { values: ex.headed.ahead, color: c.up, dashed: true, endDot: true },
                        { values: ex.headed.goal, color: c.warning, dashed: true },
                      ]}
                      labels={ex.headed.labels}
                    />
                  </View>
                </Glimpse>
                <View style={styles.widgets}>
                  <View style={[styles.widget, { backgroundColor: c.card }]}>
                    <Text variant="caption" color="secondary" weight="600">
                      NET WORTH
                    </Text>
                    <Text variant="title3" rounded tabular style={{ marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
                      {ex.money(ex.net)}
                    </Text>
                    <Text variant="footnote" color="up" weight="600" tabular numberOfLines={1}>
                      {ex.money(ex.monthChange, { signed: true })} this month
                    </Text>
                    <View style={{ marginTop: 'auto' }}>
                      <Sparkline points={ex.yearPoints} color={c.up} width={widgetWidth} />
                    </View>
                  </View>
                  <View style={[styles.widget, { backgroundColor: c.card }]}>
                    <Text variant="caption" color="secondary" weight="600">
                      {ex.monthName.toUpperCase()}
                    </Text>
                    <Text variant="title3" rounded tabular style={{ marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
                      {ex.money(ex.spent)}
                    </Text>
                    <Text variant="footnote" color="up" weight="600" tabular numberOfLines={1}>
                      Saved {ex.money(ex.saved)}
                    </Text>
                    <View style={[styles.meter, { backgroundColor: c.fill }]}>
                      <View style={[styles.meterFill, { width: `${Math.round(ex.spentShare * 100)}%`, backgroundColor: c.bar }]} />
                    </View>
                  </View>
                </View>
                <Text variant="footnote" color="secondary" align="center" style={{ marginTop: 8 }}>
                  Home screen widgets
                </Text>
              </View>
              <Caption title="Go further with Pro" text="Insights and goals, widgets, iCloud sync, Excel export and Profiles." />
            </View>

            {/* 4 · Choose */}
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
                <Choice c={c} title="Spending" text="What you spend and save each month" on={spending} onPress={() => toggle('spending')}>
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

      <View style={styles.dots}>
        {Array.from({ length: PAGES }, (_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i === page ? c.text : c.tertiary }]} />
        ))}
      </View>
      {last ? (
        <Button title="Continue" onPress={finish} disabled={!networth && !spending} style={styles.button} />
      ) : (
        <Button title="Next" onPress={() => goTo(page + 1)} style={styles.button} />
      )}
    </View>
  );
}

/** A piece of the app, framed like a card. */
function Glimpse({ c, children }: { c: Colors; children: ReactNode }) {
  return <View style={[styles.glimpse, { backgroundColor: c.card }]}>{children}</View>;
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
    const monthChange = seriesChange(sliceSeries(series, '1M', today, { toToday: false })).delta;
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

    // Spending: the last full month, and the twelve months up to it.
    const cats = new Map(data.spendCategories.map((s) => [s.id, s]));
    const lastMonth = shiftMonth(currentMonthKey(), -1);
    const months = Array.from({ length: 12 }, (_, i) => shiftMonth(lastMonth, i - 11));
    const totals = months.map((k) => monthTotals(data.spend[k], cats));
    const latest = totals[totals.length - 1];
    const bars = totals.map((t, i) => ({
      value: t.expenses,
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

    return {
      money,
      net,
      yearPoints,
      yearChange: year.delta,
      yearRatio: year.ratio,
      monthChange,
      rows,
      ticks,
      tick: compact,
      monthName: formatMonth(lastMonth, { year: false }),
      spent: latest.expenses,
      earned: latest.income,
      saved: Math.max(latest.net, 0),
      spentShare: latest.income > 0 ? Math.min(latest.expenses / latest.income, 1) : 0.6,
      bars,
      categories,
      reachYear,
      headed,
    };
  }, []);
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { paddingHorizontal: layout.margin },
  visual: { flex: 1, justifyContent: 'center' },
  glimpse: { borderRadius: 24, padding: 18, overflow: 'hidden' },
  hero: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  bleed: { marginTop: 10, marginHorizontal: -18 },
  chartGap: { marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  rowValue: { minWidth: 90, textAlign: 'right' },
  caption: { paddingTop: 20, paddingBottom: 8, paddingHorizontal: 8 },
  widgets: { flexDirection: 'row', gap: 12, marginTop: 12 },
  widget: { flex: 1, aspectRatio: 1, borderRadius: 22, padding: 14, justifyContent: 'space-between' },
  meter: { height: 8, borderRadius: 4, overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4 },
  choice: { borderRadius: 20, borderWidth: 2, padding: 16, marginBottom: 12 },
  choiceTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  choiceChart: { marginHorizontal: -16 },
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 14 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  button: { height: 52, borderRadius: 26 },
});
