import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changeYear, debtPlan, formatTook, historyYears, milestones, movers, payoffMonths, topMovers } from '../progress';
import { netWorthHistory } from '../trends';
import type { Account, NWCategory, Snapshot } from '../types';

const nwCategories: NWCategory[] = [
  { id: 'cash', name: 'Cash', kind: 'asset', order: 0 },
  { id: 'loan', name: 'Loans', kind: 'liability', order: 1 },
];
const accounts: Account[] = [
  { id: 'a', name: 'Savings', categoryId: 'cash', createdAt: 0, closed: false },
  { id: 'b', name: 'Brokerage', categoryId: 'cash', createdAt: 0, closed: false },
  { id: 'c', name: 'Car loan', categoryId: 'loan', createdAt: 0, closed: false, apr: 6 },
  { id: 'd', name: 'Card', categoryId: 'loan', createdAt: 0, closed: false, apr: 20 },
];
let n = 0;
const snap = (accountId: string, date: string, dollars: number): Snapshot => ({
  id: String(++n),
  accountId,
  date,
  value: dollars * 100,
  createdAt: n,
});

const data = {
  accounts,
  nwCategories,
  snapshots: [
    snap('a', '2025-10-05', 8_000),
    snap('c', '2025-10-05', 6_000),
    snap('a', '2025-11-05', 12_000),
    snap('c', '2025-11-05', 5_500),
    snap('a', '2025-12-05', 18_000),
    snap('c', '2025-12-05', 5_000),
    snap('a', '2026-01-05', 30_000),
    snap('c', '2026-01-05', 4_500),
    // Opened in February: its first balance isn't growth, and a new debt isn't falling behind.
    snap('b', '2026-02-05', 40_000),
    snap('d', '2026-02-05', 1_000),
    snap('a', '2026-02-05', 29_000),
    snap('c', '2026-02-05', 4_000),
    snap('b', '2026-03-05', 46_000),
    snap('c', '2026-03-05', 3_500),
    snap('d', '2026-03-05', 1_000),
  ],
};
const today = '2026-03-20';

test('changeYear: months of a year, averaged over the finished ones', () => {
  const history = netWorthHistory(data, today);
  assert.deepEqual(historyYears(history), [2026, 2025]);
  const y = changeYear(history, 2026);
  assert.equal(y.months[0]?.change, 12_500_00);
  // Brokerage opened at $40K, card at $1K: only Savings -1K and the loan +500 count.
  assert.equal(y.months[1]?.change, -500_00);
  assert.equal(y.months[2]?.finished, false);
  assert.equal(y.months[3], null);
  assert.equal(y.counted, 2);
  assert.equal(y.average, 6_000_00);
});

test('milestones: the standard ladder, with when and how long each took', () => {
  const history = netWorthHistory(data, today);
  const m = milestones(history, 5_000_00)!;
  // Started at $2K (8K - 6K) in October 2025.
  assert.equal(m.start.amount, 2_000_00);
  assert.deepEqual(m.earlier, [1_000_00]);
  assert.deepEqual(
    m.reached.map((r) => [r.amount / 100, `${r.month.year}-${r.month.month}`, r.took]),
    [
      [10_000, '2025-12', 2],
      [25_000, '2026-1', 1],
      [50_000, '2026-2', 1],
    ],
  );
  // 46K + 29K - 3.5K - 1K = 70.5K now; $100K next, 29.5K to go at 5K a month = 6 months.
  assert.equal(m.next?.amount, 100_000_00);
  assert.equal(m.next?.toGo, 29_500_00);
  assert.deepEqual(m.next?.month, { year: 2026, month: 9 });
  assert.equal(milestones(history, null)!.next?.month, null);
  assert.equal(milestones([], 1)?.reached, undefined);
  // Started at $164K: $1K-$150K already passed, $200K next.
  const big = milestones([{ year: 2026, month: 11, end: 164_000_00 } as (typeof history)[number]], null)!;
  assert.deepEqual(big.earlier.map((a) => a / 100), [1_000, 10_000, 25_000, 50_000, 100_000, 150_000]);
  assert.deepEqual(big.reached, []);
  assert.equal(big.next?.amount, 200_000_00);
  // Below zero: nothing passed yet, $1K next.
  const neg = milestones([{ year: 2026, month: 11, end: -5_000_00 } as (typeof history)[number]], null)!;
  assert.deepEqual(neg.earlier, []);
  assert.equal(neg.next?.amount, 1_000_00);
});

test('formatTook', () => {
  assert.equal(formatTook(0), 'Same month');
  assert.equal(formatTook(10), '10 mo');
  assert.equal(formatTook(12), '1 yr');
  assert.equal(formatTook(28), '2 yr 4 mo');
});

test('movers: a year of change per account, new accounts from their first balance', () => {
  const list = movers(data, 2026, today);
  assert.deepEqual(
    list.map((m) => [m.account.name, m.change / 100]),
    [
      ['Savings', 11_000],
      ['Brokerage', 6_000],
      ['Car loan', 1_500],
    ],
  );
  assert.equal(list.find((m) => m.account.id === 'c')?.debt, true);
  assert.equal(list[0].ratio, 11_000 / 18_000);
  // Sparkline points run the year; a debt is drawn as minus what's owed, so paying it down rises.
  for (const m of list) {
    const pts = m.points;
    assert.equal(pts[pts.length - 1].value, m.debt ? -m.end : m.end);
    assert.equal(pts[pts.length - 1].value - pts[0].value, m.change);
  }
  const withLoss = [...list, { ...list[0], change: -100_00 }, { ...list[0], change: -500_00 }];
  assert.deepEqual(
    topMovers(withLoss).map((m) => m.change / 100),
    [11_000, 6_000, 1_500, -500, -100],
  );
});

test('debtPlan: pace from the total coming down, paid in the payoff order', () => {
  const plan = debtPlan(data, today, 'avalanche')!;
  assert.equal(plan.owed, 4_500_00);
  assert.deepEqual(
    plan.history.map((h) => h.owed / 100),
    [6_000, 5_500, 5_000, 4_500, 5_000, 4_500],
  );
  // Each finished month the loan came down $500; the card added in February isn't counted as more owed.
  assert.equal(plan.perMonth, 500_00);
  // Card (20%) first: $1,000 in 2 months, then the loan's $3,500: 9 months in all.
  assert.deepEqual(
    plan.debts.map((d) => [d.account.name, d.paidOff]),
    [
      ['Card', { year: 2026, month: 5 }],
      ['Car loan', { year: 2026, month: 12 }],
    ],
  );
  assert.deepEqual(plan.payoff, { year: 2026, month: 12 });
  const snowball = debtPlan(data, today, 'snowball')!;
  assert.equal(snowball.debts[0].account.name, 'Card');
});

test('debtPlan: nothing owed, or no pace yet', () => {
  const none = { ...data, snapshots: data.snapshots.filter((s) => s.accountId === 'a') };
  assert.equal(debtPlan(none, today, 'avalanche'), null);
  const young = { ...data, snapshots: data.snapshots.filter((s) => s.date >= '2026-02-01') };
  const plan = debtPlan(young, today, 'avalanche')!;
  assert.equal(plan.perMonth, null);
  assert.equal(plan.payoff, null);
  assert.equal(plan.debts[0].paidOff, null);
});

test('payoffMonths: interest is counted, so a payoff speeds up as the balance shrinks', () => {
  // $100K at 6% falling $300 a month: about $800 a month goes in, $500 of it interest at first.
  const [months] = payoffMonths([{ balance: 100_000_00, apr: 6 }], 300_00);
  assert.ok(months! > 190 && months! < 210, String(months));
  assert.deepEqual(payoffMonths([{ balance: 1_000_00 }], 0), [null]);
  assert.deepEqual(payoffMonths([{ balance: 1_000_00 }, { balance: 500_00 }], 500_00), [2, 3]);
});
