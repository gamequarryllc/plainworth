import { monthlyInterest, sortDebts } from './debts';
import { dayNumber, monthKey, parseDateKey } from './dates';
import { valueAt, type Month } from './insights';
import { kindOf, seriesByAccount, summarizeAccounts, type SeriesPoint } from './networth';
import { monthsBetween, shift, type NetWorthMonth } from './trends';
import type { Account, Cents, Data, DateKey, PayoffOrder } from './types';

/**
 * Net worth progress for the Insights cards that look at it from other
 * angles: month by month, milestones reached, which accounts moved it, and
 * when debts will be gone. Balances only, never Spending.
 */

type NWData = Pick<Data, 'accounts' | 'snapshots' | 'nwCategories'>;

const firstDay = (m: Month) => dayNumber(`${monthKey(m.year, m.month)}-01`);
const lastDay = (m: Month) => firstDay(shift(m, 1)) - 1;

/** Years with a balance in them, newest first. */
export function historyYears(history: NetWorthMonth[]): number[] {
  return [...new Set(history.map((m) => m.year))].sort((a, b) => b - a);
}

export interface ChangeYear {
  /** Twelve entries, January first: null before the first balance and for months still to come. */
  months: (NetWorthMonth | null)[];
  /** The average change over the year's finished months, or null before one has finished. */
  average: Cents | null;
  /** Finished months in the average. */
  counted: number;
}

/** How much net worth moved in each month of a year, and on average. */
export function changeYear(history: NetWorthMonth[], year: number): ChangeYear {
  const byMonth = new Map(history.filter((m) => m.year === year).map((m) => [m.month, m]));
  const months = Array.from({ length: 12 }, (_, i) => byMonth.get(i + 1) ?? null);
  const done = months.filter((m): m is NetWorthMonth => m != null && m.finished);
  return {
    months,
    average: done.length ? Math.round(done.reduce((s, m) => s + m.change, 0) / done.length) : null,
    counted: done.length,
  };
}

/** The standard round numbers worth marking, in dollars: closer together while they're small. */
const MILESTONE_DOLLARS = [
  1_000, 10_000, 25_000, 50_000, 100_000, 150_000, 200_000, 250_000, 300_000, 400_000, 500_000, 750_000,
  1_000_000, 1_250_000, 1_500_000, 2_000_000, 2_500_000, 3_000_000, 4_000_000, 5_000_000, 7_500_000, 10_000_000,
  15_000_000, 20_000_000, 25_000_000, 50_000_000, 100_000_000,
];
export const MILESTONES: Cents[] = MILESTONE_DOLLARS.map((d) => d * 100);

export interface Milestone {
  amount: Cents;
  month: Month;
  /** Months since the row before it (the start, or the milestone before). */
  took: number;
}

export interface Milestones {
  /** Where net worth stood in the first month: milestones already passed then weren't reached here. */
  start: { amount: Cents; month: Month };
  /** Milestones net worth was already at or above in the first month, smallest first (when isn't known). */
  earlier: Cents[];
  /** Milestones reached since, oldest first: the first month that ended at or above each. */
  reached: Milestone[];
  /** The next one up from the highest net worth so far. */
  next: {
    amount: Cents;
    toGo: Cents;
    /** About when, at the saving pace; null without a pace that gets there in 50 years. */
    month: Month | null;
  } | null;
}

/**
 * Round numbers net worth has passed, and when. Each counts the first time
 * a month ended at or above it, so dipping back under later doesn't take it away.
 */
export function milestones(history: NetWorthMonth[], perMonth: Cents | null): Milestones | null {
  if (!history.length) return null;
  const first = history[0];
  const start = { amount: first.end, month: { year: first.year, month: first.month } };
  const earlier = MILESTONES.filter((a) => a <= first.end);
  const reached: Milestone[] = [];
  let high = first.end;
  let prev: Month = start.month;
  for (const m of history.slice(1)) {
    for (const amount of MILESTONES) {
      if (amount <= high) continue;
      if (amount > m.end) break;
      const month = { year: m.year, month: m.month };
      reached.push({ amount, month, took: monthsBetween(prev, month) });
      prev = month;
    }
    high = Math.max(high, m.end);
  }
  const amount = MILESTONES.find((a) => a > high);
  const current = history[history.length - 1];
  let next: Milestones['next'] = null;
  if (amount != null) {
    const toGo = amount - current.end;
    const months = perMonth != null && perMonth > 0 ? Math.ceil(toGo / perMonth) : null;
    next = {
      amount,
      toGo,
      month: months != null && months <= 600 ? shift({ year: current.year, month: current.month }, Math.max(months, 1)) : null,
    };
  }
  return { start, earlier, reached, next };
}

/** "10 mo", "1 yr", "2 yr 4 mo". */
export function formatTook(months: number): string {
  if (months < 1) return 'Same month';
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (!y) return `${m} mo`;
  return m ? `${y} yr ${m} mo` : `${y} yr`;
}

export interface Mover {
  account: Account;
  /** What the account added to net worth: for a debt, paying it down counts as adding. */
  change: Cents;
  /** The change against where it started, for an asset that started above zero. */
  ratio: number | null;
  debt: boolean;
  /** The balance at the end of the year (today for this one); what's owed, for a debt. */
  end: Cents;
  /**
   * The year's balances for a sparkline, from the start of the year (or the first
   * balance) to the end. A debt is drawn as minus what's owed, so paying it down rises.
   */
  points: SeriesPoint[];
}

/**
 * How much each account moved net worth over a year (so far, for this one),
 * biggest gain first. An account added during the year counts from its first
 * balance, so opening it isn't mistaken for growth. Accounts that didn't move are left out.
 */
export function movers(data: NWData, year: number, today: DateKey): Mover[] {
  const todayDay = dayNumber(today);
  const from = firstDay({ year, month: 1 }) - 1;
  const to = Math.min(lastDay({ year, month: 12 }), todayDay);
  if (to <= from) return [];
  const cats = new Map(data.nwCategories.map((c) => [c.id, c]));
  const perAccount = seriesByAccount(data.snapshots);
  const out: Mover[] = [];
  for (const account of data.accounts) {
    const points = perAccount.get(account.id);
    const end = points ? valueAt(points, to) : undefined;
    if (!points || end == null) continue;
    const start = valueAt(points, from) ?? points[0].value;
    const debt = kindOf(account, cats) === 'liability';
    const change = debt ? start - end : end - start;
    if (Math.round(change / 100) === 0) continue;
    const sign = debt ? -1 : 1;
    const first = points[0].day > from ? points[0].day : from;
    const line: SeriesPoint[] = [{ day: first, value: sign * start }];
    for (const p of points) if (p.day > first && p.day <= to) line.push({ day: p.day, value: sign * p.value });
    if (line[line.length - 1].day < to) line.push({ day: to, value: sign * end });
    out.push({ account, change, debt, end, points: line, ratio: !debt && start > 0 ? change / start : null });
  }
  return out.sort((a, b) => b.change - a.change);
}

/** The biggest gains then the biggest losses, at most `up` and `down` of each. */
export function topMovers(list: Mover[], up = 3, down = 2): Mover[] {
  const gains = list.filter((m) => m.change > 0).slice(0, up);
  const losses = list
    .filter((m) => m.change < 0)
    .slice(-down)
    .reverse();
  return [...gains, ...losses];
}

export interface DebtPlan {
  /** What was owed at the end of each month from the first debt entered, the current month last (owed today). */
  history: (Month & { owed: Cents })[];
  owed: Cents;
  /** How much less is owed in an average finished month, over the last twelve; null before two have finished. */
  perMonth: Cents | null;
  /** When it would all be paid at that pace; null without a pace that gets there in 50 years. */
  payoff: Month | null;
  /** Each debt still owed, in the payoff order, with when it would be paid if the pace went to each in turn. */
  debts: { account: Account; balance: Cents; paidOff: Month | null }[];
  /** What would be owed at the end of each month from next month to the payoff; empty without a payoff date. */
  ahead: (Month & { owed: Cents })[];
}

/**
 * Total debt over time and when it would be gone at the recent pace. The pace
 * is how fast the total has come down; it goes to the debts in the payoff
 * order, one after another, to say when each would be paid. A debt added
 * along the way counts from its first balance, so a new loan isn't mistaken
 * for falling behind. Null when nothing is owed.
 */
export function debtPlan(data: NWData, today: DateKey, order: PayoffOrder): DebtPlan | null {
  const cats = new Map(data.nwCategories.map((c) => [c.id, c]));
  const debtAccounts = data.accounts.filter((a) => kindOf(a, cats) === 'liability');
  const ids = new Set(debtAccounts.map((a) => a.id));
  const perAccount = new Map([...seriesByAccount(data.snapshots)].filter(([id]) => ids.has(id)));
  if (!perAccount.size) return null;

  const t = parseDateKey(today);
  const now: Month = { year: t.y, month: t.m };
  const todayDay = dayNumber(today);
  let firstDebtDay = Infinity;
  for (const points of perAccount.values()) firstDebtDay = Math.min(firstDebtDay, points[0].day);
  const fd = new Date(firstDebtDay * 86_400_000);
  const first: Month = { year: fd.getUTCFullYear(), month: fd.getUTCMonth() + 1 };
  const months = Array.from({ length: Math.max(0, monthsBetween(first, now)) + 1 }, (_, i) => shift(first, i));

  const owedOn = (day: number) => {
    let sum = 0;
    for (const points of perAccount.values()) sum += Math.max(0, valueAt(points, day) ?? 0);
    return sum;
  };
  // How much the total moved in a month, each debt counted from its first balance.
  const movedIn = (m: Month) => {
    const from = firstDay(m) - 1;
    const to = Math.min(lastDay(m), todayDay);
    let sum = 0;
    for (const points of perAccount.values()) {
      const end = valueAt(points, to);
      if (end == null) continue;
      sum += Math.max(0, end) - Math.max(0, valueAt(points, from) ?? points[0].value);
    }
    return sum;
  };

  const history = months.map((m) => ({ ...m, owed: owedOn(Math.min(lastDay(m), todayDay)) }));
  const owed = history[history.length - 1].owed;
  if (owed <= 0) return null;

  // Finished months after the first, which only holds first balances.
  const done = months.slice(1, -1).slice(-12);
  const perMonth = done.length >= 2 ? Math.round(-done.reduce((s, m) => s + movedIn(m), 0) / done.length) : null;
  const summaries = summarizeAccounts(debtAccounts, data.snapshots, data.nwCategories);
  const sorted = sortDebts(
    [...summaries.values()].filter((s) => s.balance > 0),
    order,
  );
  const { paidOff, path } = simulatePayoff(
    sorted.map((s) => ({ balance: s.balance, apr: s.account.apr })),
    perMonth,
  );
  const debts = sorted.map((s, i) => ({
    account: s.account,
    balance: s.balance,
    paidOff: paidOff[i] != null ? shift(now, paidOff[i]!) : null,
  }));
  const last = paidOff.length && paidOff.every((m) => m != null) ? Math.max(...(paidOff as number[])) : null;
  return {
    history,
    owed,
    perMonth,
    payoff: last != null ? shift(now, last) : null,
    debts,
    ahead: path.map((owed, i) => ({ ...shift(now, i + 1), owed })),
  };
}

/**
 * Months from now until each debt is paid, in order, or null past 50 years.
 * What's paid each month is the recent drop in what's owed plus the interest
 * that was being covered on top of it (from each debt's rate, when entered).
 * Interest keeps building on each balance, and the whole payment goes to the
 * first debt still owed, rolling to the next once it's paid, so the payoff
 * speeds up as balances (and their interest) shrink.
 */
export function payoffMonths(debts: { balance: Cents; apr?: number }[], perMonth: Cents | null): (number | null)[] {
  return simulatePayoff(debts, perMonth).paidOff;
}

function simulatePayoff(
  debts: { balance: Cents; apr?: number }[],
  perMonth: Cents | null,
): { paidOff: (number | null)[]; path: Cents[] } {
  const out: (number | null)[] = debts.map(() => null);
  const path: Cents[] = [];
  if (perMonth == null || perMonth <= 0) return { paidOff: out, path };
  const payment = perMonth + debts.reduce((s, d) => s + monthlyInterest(d.balance, d.apr), 0);
  const left = debts.map((d) => d.balance);
  for (let month = 1; month <= 600 && left.some((b) => b > 0); month++) {
    let pay = payment;
    left.forEach((b, i) => {
      if (b > 0) left[i] = b + monthlyInterest(b, debts[i].apr);
    });
    for (let i = 0; i < left.length && pay > 0; i++) {
      if (left[i] <= 0) continue;
      const paid = Math.min(pay, left[i]);
      left[i] -= paid;
      pay -= paid;
      if (left[i] <= 0) out[i] = month;
    }
    path.push(left.reduce((sum, b) => sum + Math.max(0, b), 0));
  }
  return { paidOff: out, path: out.every((m) => m != null) ? path : [] };
}
