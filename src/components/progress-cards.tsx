import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useToday } from '@/hooks/use-today';
import type { FormatMoney } from '@/hooks/use-money';
import { PAYOFF_ORDERS } from '@/lib/debts';
import { MONTHS, MONTHS_SHORT, parseDateKey } from '@/lib/dates';
import { shownYear, type Month } from '@/lib/insights';
import { dollarsUp, formatPercent, MASK, roundsToZero, tickLabels } from '@/lib/money';
import {
  changeYear,
  debtPlan,
  formatTook,
  historyYears,
  milestones,
  movers,
  topMovers,
  type DebtPlan,
  type Mover,
} from '@/lib/progress';
import { netWorthHistory, netWorthPace, type NetWorthMonth } from '@/lib/trends';
import type { ChangeView } from '@/lib/types';
import { useStore } from '@/store';
import { useColors } from '@/theme';

import { ChangeAxis, ChangeBars, changeScale, type ChangeBar } from './change-bars';
import { ChangeList } from './change-list';
import { ClimbChart } from './climb-chart';
import { DebtChart } from './debt-chart';
import { InsightCard } from './insight-card';
import { Sparkline } from './sparkline';
import { StatTiles, type Tile } from './stat-tiles';
import { PageSummary } from './page-summary';
import { ViewMenu } from './view-menu';
import type { ViewOption } from './view-menu.types';
import { YearPager } from './year-pager';
import { Text } from './text';

/**
 * Net Worth cards that look at progress from other sides: month by month,
 * debts, milestones and the accounts behind it. Balances only, so they read
 * the same whether Spending is used or not.
 */

/** How a card shows in the Pro preview or while it waits for history (see useLock on the Insights page). */
export interface Lock {
  locked: boolean;
  money: FormatMoney;
  card: { locked?: boolean; onPress?: () => void; waiting?: string };
  text: (answer: string, teaser: string) => string;
}

/** The ways Monthly Change can be drawn, picked from the small menu by its label. */
const CHANGE_VIEWS = [
  { key: 'bars', title: 'Bars', icon: 'chart.bar' },
  { key: 'climb', title: 'Climb', icon: 'chart.bar.xaxis.ascending' },
  { key: 'list', title: 'List', icon: 'list.bullet' },
] as const satisfies readonly ViewOption<ChangeView>[];

const CHANGE_NOTES: Record<ChangeView, string> = {
  bars: 'Tap a bar to see that month, or swipe for other years. The dashed line is the average of the finished months.',
  climb: 'Each bar starts where the month before ended and steps up or down, so you see the year climb. Tap a bar to see that month, or swipe for other years.',
  list: 'Newest month first. Tap a month to see it, or swipe for other years.',
};

const monthName = (m: Month) => `${MONTHS[m.month - 1]} ${m.year}`;
const shortName = (m: Month) => `${MONTHS_SHORT[m.month - 1]} ${m.year}`;

function useNWData() {
  const accounts = useStore((s) => s.accounts);
  const snapshots = useStore((s) => s.snapshots);
  const nwCategories = useStore((s) => s.nwCategories);
  return { accounts, snapshots, nwCategories };
}

export function useNetWorthHistory(): NetWorthMonth[] {
  const today = useToday();
  return netWorthHistory(useNWData(), today);
}

/** Years an account moved in, newest first: the years Biggest Movers can show. */
export function useMoverYears(): number[] {
  const today = useToday();
  const data = useNWData();
  const history = netWorthHistory(data, today);
  return historyYears(history).filter((y) => movers(data, y, today).length > 0);
}

export function useDebtPlan(): DebtPlan | null {
  const today = useToday();
  const order = useStore((s) => s.settings.payoffOrder);
  return debtPlan(useNWData(), today, order);
}

/**
 * The top of Insights › Net Worth: where net worth stands, how it moved this
 * month and this year, and three numbers from the cards below (pace, the next
 * milestone, the debt-free date) so the page reads as one picture.
 */
export function NetWorthSummary({ lock }: { lock: Lock }) {
  const money = lock.money;
  const today = useToday();
  const thisYear = parseDateKey(today).y;
  const history = useNetWorthHistory();
  const plan = useDebtPlan();
  if (!history.length) return null;
  const now = history[history.length - 1];
  const signed = (cents: number) => (roundsToZero(cents) ? money(0, { whole: true }) : money(cents, { whole: true, signed: true }));
  const short = (cents: number) => money(cents, { whole: true, compact: true });
  const tone = (cents: number) => (roundsToZero(cents) ? 'text' : cents > 0 ? 'up' : 'down') as 'up' | 'down' | 'text';
  const year = history.filter((m) => m.year === thisYear).reduce((s, m) => s + m.change, 0);
  const pace = netWorthPace(history);
  const ms = milestones(history, pace?.perMonth ?? null);

  const tiles: Tile[] = [];
  tiles.push(
    pace
      ? { label: 'Monthly Pace', value: pace.perMonth === 0 ? short(0) : money(pace.perMonth, { whole: true, compact: true, signed: true }), color: tone(pace.perMonth) }
      : { label: 'This Year', value: signed(year), color: tone(year) },
  );
  if (ms?.next) {
    tiles.push({ label: 'Next Milestone', value: short(ms.next.amount), detail: ms.next.month ? `About ${shortName(ms.next.month)}` : undefined });
  }
  if (plan?.payoff) tiles.push({ label: 'Debt-Free', value: lock.locked ? MASK : shortName(plan.payoff) });
  else if (plan) tiles.push({ label: 'Owed', value: short(plan.owed) });
  else {
    const last12 = history.slice(-12).reduce((s, m) => s + m.change, 0);
    tiles.push({ label: '12 Months', value: signed(last12), color: tone(last12) });
  }

  return (
    <PageSummary
      label="Net Worth"
      value={money(now.end, { whole: true })}
      parts={[
        { text: `${signed(now.change)} ${now.finished ? MONTHS[now.month - 1] : `in ${MONTHS[now.month - 1]}`}`, color: tone(now.change) },
        ...(now.year === thisYear && history.some((m) => m.year === thisYear && (m.month !== now.month)) ? [{ text: `${signed(year)} this year`, color: tone(year) }] : []),
      ]}>
      {tiles.length > 1 ? <StatTiles tiles={tiles.slice(0, 3)} boxed /> : null}
    </PageSummary>
  );
}

/**
 * How much net worth moved this month, big, with the average beside it. The
 * bars below show each month; tap one to make it the number. A past year
 * leads with its total.
 */
export function MonthlyChangeCard({ lock }: { lock: Lock }) {
  const money = lock.money;
  const today = useToday();
  const thisYear = parseDateKey(today).y;
  const history = useNetWorthHistory();
  const years = historyYears(history);
  const [picked, setPicked] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const view = useStore((s) => s.settings.changeView) ?? 'bars';
  const updateSettings = useStore((s) => s.updateSettings);
  const year = shownYear(years, lock.locked ? null : picked, thisYear);
  if (!history.length) return null;
  const y = changeYear(history, year);
  const whole = (cents: number) => money(Math.abs(cents), { whole: true });
  const signed = (cents: number) => (roundsToZero(cents) ? money(0, { whole: true }) : money(cents, { whole: true, signed: true }));
  const tone = (cents: number) => (roundsToZero(cents) ? 'text' : cents > 0 ? 'up' : 'down') as 'up' | 'down' | 'text';
  const nameOf = (m: Month) => (m.year === thisYear ? MONTHS[m.month - 1] : monthName(m));

  const tapped = selected != null ? y.months[selected] : null;
  const latest = [...y.months].reverse().find((m) => m != null) ?? null;
  const focus = tapped ?? (year === thisYear ? latest : null);

  let label: string;
  let value: string;
  let color: 'up' | 'down' | 'text';
  if (focus) {
    label = `${nameOf(focus)}${focus.finished ? '' : ' so far'}`;
    value = signed(focus.change);
    color = tone(focus.change);
  } else {
    const total = y.months.reduce((s, m) => s + (m?.change ?? 0), 0);
    label = String(year);
    value = signed(total);
    color = tone(total);
  }
  const avg = y.average != null && y.counted >= 3 && !tapped && focus ? ` · ${signed(y.average)} avg` : '';
  const line = tapped ? `${label} · ended at ${whole(tapped.end)}` : `${label}${avg}`;
  const sentence = `${label}: ${value}.`;
  const barsOf = (ym: ReturnType<typeof changeYear>): ChangeBar[] =>
    ym.months.map((m, i) => ({
      value: m?.change ?? null,
      label: MONTHS_SHORT[i][0],
      faded: m != null && !m.finished,
      accessibilityLabel: m ? `${MONTHS[i]}, ${money(m.change, { whole: true, signed: true })}` : MONTHS[i],
    }));
  // One scale for every year, so the bars read as one long chart as the years slide by.
  const scales = (years.includes(year) ? years : [...years, year]).map((yr) => {
    const ym = changeYear(history, yr);
    return changeScale(barsOf(ym), ym.counted >= 3 ? ym.average : null);
  });
  const scale = {
    up: Math.max(0, ...scales.map((x) => x.up)),
    down: Math.max(0, ...scales.map((x) => x.down)),
  };

  return (
    <InsightCard
      label="Monthly Change"
      sentence={lock.text(sentence, 'See how much your net worth went up or down each month.')}
      note={`How much your net worth went up or down this month. A new account counts from its first balance, so adding one isn’t growth. ${CHANGE_NOTES[view]}`}
      stat={{ value, color, line }}
      accessory={
        <ViewMenu
          title="Show As"
          options={CHANGE_VIEWS}
          value={view}
          onChange={(v) => {
            setSelected(null);
            updateSettings({ changeView: v });
          }}
        />
      }
      {...lock.card}>
      <YearPager
        years={years}
        value={year}
        onChange={(v) => {
          setPicked(v);
          setSelected(null);
        }}
        locked={lock.locked}
        render={(yr) => {
          const ym = yr === year ? y : changeYear(history, yr);
          const sel = yr === year ? selected : null;
          const onSelect = lock.locked || yr !== year ? undefined : setSelected;
          if (view === 'climb' && !lock.locked) {
            return (
              <ClimbChart
                steps={ym.months.map((m, i) =>
                  m
                    ? {
                        from: m.end - m.change,
                        to: m.end,
                        faded: !m.finished,
                        accessibilityLabel: `${MONTHS[i]}, ${money(m.change, { whole: true, signed: true })}`,
                      }
                    : null,
                )}
                labels={MONTHS_SHORT.map((n) => n[0])}
                selected={sel}
                onSelect={onSelect}
                formatTick={(v) => money(v, { whole: true, compact: true })}
              />
            );
          }
          if (view === 'list' && !lock.locked) {
            return (
              <ChangeList
                rows={ym.months
                  .map((m, i) =>
                    m ? { index: i, name: MONTHS_SHORT[i], value: m.change, amount: signed(m.change), faded: !m.finished } : null,
                  )
                  .filter((r) => r != null)
                  .reverse()}
                selected={sel}
                onSelect={onSelect}
              />
            );
          }
          return (
            <ChangeBars
              bars={barsOf(ym)}
              selected={sel}
              onSelect={onSelect}
              average={ym.counted >= 3 ? ym.average : null}
              scale={scale}
              bare
            />
          );
        }}
        axis={
          view === 'bars' || lock.locked ? (
            <ChangeAxis
              scale={scale}
              formatTick={lock.locked ? undefined : (v) => money(v, { whole: true, compact: true })}
              average={y.counted >= 3 ? y.average : null}
            />
          ) : undefined
        }
      />
    </InsightCard>
  );
}

/** Total debt over time, and when it'll be gone at the pace it's been coming down. Only with something owed. */
export function DebtFreeCard({ lock }: { lock: Lock }) {
  const money = lock.money;
  const plan = useDebtPlan();
  const today = useToday();
  const order = useStore((s) => s.settings.payoffOrder);
  const currency = useStore((s) => s.settings.currency);
  if (!plan) return null;
  const whole = (cents: number) => money(cents, { whole: true });
  // A long one (a mortgage) puts the last payoff decades out. Leading with the
  // next debt to go keeps a win in sight, without guessing which debts count.
  const next = plan.debts[0]?.paidOff;
  const yearsOut = plan.payoff ? plan.payoff.year - parseDateKey(today).y : 0;
  const sentence = plan.payoff
    ? next && plan.debts.length > 1 && yearsOut > 5 && plan.payoff.year - next.year >= 3
      ? `${plan.debts[0].account.name} paid off by ${shortName(next)}. Debt-free by ${plan.payoff.year}.`
      : `Debt-free in ${monthName(plan.payoff)}, at this pace.`
    : plan.perMonth != null
      ? `${whole(plan.owed)} owed. It hasn’t come down lately.`
      : `${whole(plan.owed)} owed.`;
  const owedIn = (m: Month) =>
    plan.ahead.find((a) => a.year === m.year && a.month === m.month)?.owed ?? 0;
  const payoffs = plan.payoff
    ? plan.debts.flatMap((d) => (d.paidOff ? [{ month: d.paidOff, left: owedIn(d.paidOff) }] : []))
    : [];
  const orderName = PAYOFF_ORDERS.find((o) => o.key === order)?.title;
  const shown = plan.debts.slice(0, 5);

  const stat = plan.payoff
    ? { value: shortName(plan.payoff), line: 'at your pace', detail: next && plan.debts.length > 1 && yearsOut > 5 ? sentence : null }
    : { value: whole(plan.owed), line: plan.perMonth != null ? 'owed, not coming down lately' : 'owed' };
  return (
    <InsightCard
      label="Debt-Free"
      sentence={lock.text(sentence, 'See when you’ll be debt-free at the pace you’re paying it down.')}
      stat={stat}
      note={
        order === 'off'
          ? 'At the pace your debts have come down lately, paid one at a time, largest first. Each dot is a debt paid off.'
          : `At the pace your debts have come down lately, paid one at a time in your payoff order (${orderName}). Each dot is a debt paid off.`
      }
      {...lock.card}>
      <DebtChart
        history={plan.history}
        ahead={plan.ahead}
        payoffs={payoffs}
        payoffLabel={plan.payoff ? shortName(plan.payoff) : undefined}
        formatTicks={lock.locked ? undefined : (v) => tickLabels(v, currency)}
      />
      <View style={styles.rows}>
        {shown.map((d, i) => {
          const last = i === plan.debts.length - 1;
          return (
            <PayRow
              key={d.account.id}
              name={d.account.name}
              when={lock.locked ? MASK : d.paidOff ? `Paid off ${shortName(d.paidOff)}` : whole(d.balance)}
              last={last && d.paidOff != null}
            />
          );
        })}
      </View>
    </InsightCard>
  );
}

function PayRow({ name, when, last }: { name: string; when: string; last: boolean }) {
  const c = useColors();
  return (
    <View style={styles.payRow}>
      <View
        style={[
          styles.dot,
          last ? { backgroundColor: c.up } : { borderWidth: 1.5, borderColor: c.text, backgroundColor: c.card },
        ]}
      />
      <Text numberOfLines={1} style={styles.payName}>
        {name}
      </Text>
      <Text tabular color="secondary" numberOfLines={1} style={styles.payWhen}>
        {when}
      </Text>
    </View>
  );
}

/** Round numbers net worth has passed, when, how long each took, and about when the next one comes. */
export function MilestonesCard({ lock }: { lock: Lock }) {
  const c = useColors();
  const money = lock.money;
  const today = useToday();
  const thisYear = parseDateKey(today).y;
  const history = useNetWorthHistory();
  const pace = netWorthPace(history);
  const ms = milestones(history, pace?.perMonth ?? null);
  if (!ms) return null;
  const short = (cents: number) => money(cents, { whole: true, compact: true });
  const last = ms.reached[ms.reached.length - 1];
  const before = ms.reached[ms.reached.length - 2];

  let sentence: string;
  if (last) {
    const when = last.month.year === thisYear ? MONTHS[last.month.month - 1] : monthName(last.month);
    const took = last.took >= 1 ? `, ${formatTook(last.took)} after ${before ? short(before.amount) : 'you started'}` : '';
    sentence = `${short(last.amount)} in ${when}${took}.`;
  } else if (ms.next) {
    sentence = `${money(dollarsUp(ms.next.toGo), { whole: true })} to go to ${short(ms.next.amount)}.`;
  } else {
    sentence = `${short(ms.start.amount)} and counting.`;
  }

  // The standard ladder ($1K, $10K, $25K...): the ones already passed before the first month
  // (month unknown), then the ones reached since. Only the last 4 show, so a big net worth
  // starts higher up the ladder instead of filling the screen.
  const rows: { amount: string; when: string; note: string; done: boolean; line: boolean }[] = [];
  for (const amount of ms.earlier) {
    rows.push({ amount: short(amount), when: `By ${shortName(ms.start.month)}`, note: '', done: true, line: true });
  }
  for (const r of ms.reached) {
    rows.push({ amount: short(r.amount), when: shortName(r.month), note: formatTook(r.took), done: true, line: true });
  }
  rows.splice(0, Math.max(0, rows.length - 4));
  if (rows.length) rows[0].line = false;
  if (ms.next) {
    rows.push({
      amount: short(ms.next.amount),
      when: ms.next.month ? `About ${shortName(ms.next.month)}` : 'Next',
      note: `${short(dollarsUp(ms.next.toGo))} to go`,
      done: false,
      line: true,
    });
  }

  const stat = ms.next
    ? {
        value: short(ms.next.amount),
        line: ms.next.month ? `next, about ${shortName(ms.next.month)}` : 'next',
      }
    : last
      ? { value: short(last.amount), line: `reached ${shortName(last.month)}` }
      : undefined;
  return (
    <InsightCard
      label="Milestones"
      sentence={lock.text(sentence, 'See when you passed each milestone and how long each one took.')}
      stat={stat}
      note="The first month your net worth ended at or above each amount, and the time since the one before. Amounts you were already past when you started tracking show “By” your first month. The next one’s date assumes your pace over the last 12 months."
      {...lock.card}>
      <View style={styles.timeline}>
        {rows.map((r, i) => (
          <View key={`${r.amount}-${i}`} style={styles.stepRow}>
            <View style={styles.rail}>
              {r.line ? <View style={[styles.railLine, styles.railTop, { backgroundColor: c.up }]} /> : null}
              {i < rows.length - 1 ? (
                <View
                  style={[
                    styles.railLine,
                    styles.railBottom,
                    { backgroundColor: rows[i + 1].done ? c.up : c.fillStrong },
                  ]}
                />
              ) : null}
              <View
                style={[
                  styles.stepDot,
                  r.done
                    ? { backgroundColor: c.up }
                    : { backgroundColor: c.card, borderWidth: 1.5, borderColor: c.secondary },
                ]}
              />
            </View>
            <Text weight="600" tabular color={r.done ? 'text' : 'secondary'} style={styles.stepAmount} numberOfLines={1}>
              {r.amount}
            </Text>
            <Text tabular color="secondary" numberOfLines={1} style={styles.flex}>
              {r.when}
            </Text>
            <Text variant="footnote" tabular color="tertiary" numberOfLines={1}>
              {r.note}
            </Text>
          </View>
        ))}
      </View>
    </InsightCard>
  );
}

/** The accounts that moved net worth most in a year: the biggest gains, then the biggest drops. */
export function BiggestMoversCard({ lock }: { lock: Lock }) {
  const today = useToday();
  const thisYear = parseDateKey(today).y;
  const data = useNWData();
  const years = useMoverYears();
  const [picked, setPicked] = useState<number | null>(null);
  const year = shownYear(years, lock.locked ? null : picked, years[0] ?? thisYear);
  const list = movers(data, year, today);
  const top = topMovers(list);
  if (!top.length) return null;
  const when = year === thisYear ? 'this year' : `in ${year}`;
  const best = list[0];
  const worst = list[list.length - 1];
  const sentence =
    best.change > 0
      ? best.debt
        ? `Paying down ${best.account.name} helped most ${when}.`
        : `${best.account.name} grew the most ${when}.`
      : `${worst.account.name} dropped the most ${when}.`;

  const lead = best.change > 0 ? best : worst;
  const stat = {
    value: roundsToZero(lead.change) ? lock.money(0, { whole: true }) : lock.money(lead.change, { whole: true, signed: true }),
    color: (lead.change > 0 ? 'up' : 'down') as 'up' | 'down',
    line: `${lead.account.name}, ${when}`,
  };
  return (
    <InsightCard
      label="Biggest Movers"
      sentence={lock.text(sentence, 'See which accounts moved your net worth the most.')}
      stat={stat}
      note="How much each account added to or took from your net worth. Paying down a debt adds. A new account counts from its first balance."
      {...lock.card}>
      <YearPager
        years={years}
        value={year}
        onChange={setPicked}
        locked={lock.locked}
        render={(yr) =>
          (yr === year ? top : topMovers(movers(data, yr, today))).map((m, i) => (
            <MoverRow key={m.account.id} mover={m} lock={lock} first={i === 0} />
          ))
        }
      />
    </InsightCard>
  );
}

/**
 * One account in Biggest Movers, like a row of the Stocks watchlist: name and
 * balance, a sparkline of its year, and the change on a green or red pill.
 */
function MoverRow({ mover: m, lock, first }: { mover: Mover; lock: Lock; first: boolean }) {
  const c = useColors();
  const up = m.change > 0;
  const tone = lock.locked ? c.secondary : up ? c.up : c.down;
  const balance = lock.money(m.end, { whole: true });
  const note = m.debt ? (up ? 'paid down' : 'more owed') : m.ratio != null ? formatPercent(m.ratio, { signed: true }) : '';
  return (
    <View
      style={[styles.moverRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separator }]}>
      <View style={styles.flex}>
        <Text numberOfLines={1}>{m.account.name}</Text>
        <Text variant="footnote" color="secondary" tabular numberOfLines={1}>
          {m.debt ? `${balance} owed` : balance}
        </Text>
      </View>
      <Sparkline points={m.points} color={tone} width={64} />
      <View style={styles.moverRight}>
        <View style={[styles.moverPill, { backgroundColor: tone }]}>
          <Text weight="600" tabular color="#fff" numberOfLines={1}>
            {lock.money(m.change, { whole: true, signed: true })}
          </Text>
        </View>
        {note ? (
          <Text variant="caption" color="secondary" tabular numberOfLines={1}>
            {lock.locked ? MASK : note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: 8 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  flex: { flex: 1 },
  payName: { flex: 1, minWidth: '35%' },
  payWhen: { flexShrink: 1 },
  timeline: { marginTop: 2 },
  stepRow: { flexDirection: 'row', alignItems: 'center', minHeight: 34, gap: 10 },
  rail: { width: 14, alignSelf: 'stretch', minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  railLine: { position: 'absolute', width: 2, left: 6 },
  railTop: { top: 0, bottom: '50%' },
  railBottom: { top: '50%', bottom: 0 },
  stepDot: { width: 11, height: 11, borderRadius: 6 },
  stepAmount: { minWidth: 64 },
  moverRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  moverRight: { alignItems: 'flex-end', gap: 2, minWidth: 88 },
  moverPill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, minWidth: 72, alignItems: 'flex-end' },
});
