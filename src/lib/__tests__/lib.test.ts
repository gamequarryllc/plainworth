import assert from 'node:assert/strict';
import { test } from 'node:test';

import { valueTicks } from '../axis';
import { addMonths, dayNumber, keyFromDayNumber, shiftMonth } from '../dates';
import { centsToInput, dollarsDown, dollarsUp, fitMoney, formatMoney, goalPercent, neededPercent, formatSignedTyping, formatTyping, MAX_DIGITS, parseAmount, roundsToZero, tickLabels } from '../money';
import { buildSeries, seriesByAccount, sliceSeries, seriesChange, summarizeAccounts, totalsOf, updatesByAccount } from '../networth';
import { DATA_VERSION, emptyData } from '../../store/defaults';
import { migrate } from '../../store/migrate';
import { categoriesForMonth, categoryTotals, earnedTotals, mergeSameNames, yearSummary } from '../spending';
import type { Account, NWCategory, Snapshot, SpendCategory } from '../types';

test('dates', () => {
  assert.equal(addMonths('2026-03-31', -1), '2026-02-28');
  assert.equal(addMonths('2024-03-31', -1), '2024-02-29');
  assert.equal(addMonths('2026-01-15', -12), '2025-01-15');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2025-12', 1), '2026-01');
  assert.equal(keyFromDayNumber(dayNumber('2026-11-01')), '2026-11-01');
});

test('money parse/format', () => {
  assert.equal(parseAmount('1,234.56'), 123456);
  assert.equal(parseAmount('$45'), 4500);
  assert.equal(parseAmount('120+45.50-10'), 15550);
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('.'), null);
  assert.equal(parseAmount('0.1'), 10);
  assert.equal(formatMoney(123456, 'USD'), '$1,234.56');
  assert.equal(formatMoney(-500, 'USD', { signed: true }), '−$5.00');
  assert.equal(formatMoney(500, 'USD', { signed: true }), '+$5.00');
  assert.equal(formatMoney(1_234_567_00, 'USD', { compact: true }), '$1.2M');
  assert.equal(formatTyping('1234567.891'), '1,234,567.89');
  assert.equal(formatTyping('.5'), '0.5');
  assert.equal(formatTyping('007'), '7');
  assert.equal(formatTyping('1,000.'), '1,000.');
});

test('money: a comma on the keypad is the decimal point', () => {
  // The number pad shows a comma in much of Europe and Latin America.
  assert.equal(formatTyping('12,'), '12.');
  assert.equal(formatTyping(formatTyping('12,') + '5'), '12.5');
  assert.equal(formatTyping('1,250,'), '1,250.');
  // The commas we put in ourselves are still just grouping.
  assert.equal(formatTyping('1,2345'), '12,345');
  // Already has a decimal point: a comma adds nothing.
  assert.equal(formatTyping('12.5,'), '12.5');
  // Currencies without cents have no decimal point to type.
  assert.equal(formatTyping('1500,', 0), '1,500');
});

test('money: amounts stop at twelve digits', () => {
  assert.equal(MAX_DIGITS, 12);
  assert.equal(formatTyping('9'.repeat(17)), '999,999,999,999');
  assert.equal(formatTyping('9'.repeat(17) + '.99'), '999,999,999,999.99');
});

test('money: nothing that shows as zero gets a sign', () => {
  assert.equal(formatMoney(-40, 'USD', { whole: true }), '$0');
  assert.equal(formatMoney(-40, 'USD', { whole: true, signed: true }), '$0');
  assert.equal(formatMoney(40, 'USD', { whole: true, signed: true }), '$0');
  assert.equal(formatMoney(-40, 'USD'), '−$0.40');
  assert.equal(formatMoney(-60, 'USD', { whole: true }), '−$1');
  assert.equal(roundsToZero(-49), true);
  assert.equal(roundsToZero(50), false);
});

test('money: a balance below zero', () => {
  // A saved balance below zero opens with its minus sign and keeps it while the digits change.
  assert.equal(formatSignedTyping(centsToInput(-125_00)), '−125');
  assert.equal(formatSignedTyping(centsToInput(-1234_56)), '−1,234.56');
  assert.equal(formatSignedTyping('−1,2345'), '−12,345');
  assert.equal(parseAmount('−1,234.56'), -1234_56);
  assert.equal(parseAmount(formatSignedTyping(centsToInput(-125_00))), -125_00);
  // A digit or the decimal key typed in front of the minus doesn't lose it.
  assert.equal(formatSignedTyping('1−200'), '−1,200');
  assert.equal(parseAmount(formatSignedTyping('5−200.50')), -5200_50);
  assert.equal(formatSignedTyping('.−200'), '−0.20');
  // Deleting the minus makes it positive.
  assert.equal(formatSignedTyping('125'), '125');
  assert.equal(formatSignedTyping(centsToInput(125_00)), '125');
  // A minus alone isn't an amount yet, and zero has no sign.
  assert.equal(parseAmount(formatSignedTyping('−')), null);
  assert.equal(Object.is(parseAmount('−0'), -0), false);
});

test('money: chart labels never repeat, and big amounts fit their column', () => {
  assert.deepEqual(tickLabels([10_000_00, 10_010_00, 10_020_00, 10_030_00], 'USD'), ['$10K', '$10.01K', '$10.02K', '$10.03K']);
  assert.deepEqual(tickLabels([0, 50_000_00, 100_000_00], 'USD'), ['$0', '$50K', '$100K']);
  assert.equal(new Set(tickLabels([1_000_00, 1_000_50, 1_001_00], 'USD')).size, 3);
  assert.equal(fitMoney(1_250_00, 'USD', 9), '$1,250');
  assert.equal(fitMoney(1_469_120_00, 'USD', 9), '$1.47M');
  assert.equal(fitMoney(-1_469_120_00, 'USD', 9), '−$1.47M');
});

const cats: NWCategory[] = [
  { id: 'cash', name: 'Cash', kind: 'asset', order: 0 },
  { id: 'loan', name: 'Loans', kind: 'liability', order: 1 },
];
const accounts: Account[] = [
  { id: 'a', name: 'Savings', categoryId: 'cash', createdAt: 0, closed: false },
  { id: 'b', name: 'Car loan', categoryId: 'loan', createdAt: 0, closed: false },
];
const snaps: Snapshot[] = [
  { id: '1', accountId: 'a', date: '2026-01-01', value: 100_00, createdAt: 1 },
  { id: '2', accountId: 'b', date: '2026-01-01', value: 30_00, createdAt: 2 },
  { id: '3', accountId: 'a', date: '2026-02-01', value: 150_00, createdAt: 3 },
  { id: '4', accountId: 'a', date: '2026-02-01', value: 160_00, createdAt: 4 },
  { id: '5', accountId: 'b', date: '2026-03-01', value: 20_00, createdAt: 5 },
];

test('net worth series and totals', () => {
  const series = buildSeries(snaps, accounts, cats, { signed: true });
  assert.deepEqual(
    series.map((p) => p.value),
    // Two entries for Savings on Feb 1 are two updates, even saved a moment apart.
    [70_00, 120_00, 130_00, 140_00],
  );
  const summaries = summarizeAccounts(accounts, snaps, cats);
  assert.equal(summaries.get('a')!.balance, 160_00);
  assert.equal(summaries.get('a')!.lastChange, 10_00);
  assert.deepEqual(totalsOf(summaries.values()), { assets: 160_00, liabilities: 20_00, net: 140_00 });
  const loanOnly = buildSeries(snaps, accounts, cats, { include: (a) => a.categoryId === 'loan' });
  assert.deepEqual(
    loanOnly.map((p) => p.value),
    [30_00, 20_00],
  );
});

test('slicing a series to a range', () => {
  const series = buildSeries(snaps, accounts, cats, { signed: true });
  const oneMonth = sliceSeries(series, '1M', '2026-03-15');
  // value as of Feb 15 (130.00 → 140.00 on Mar 1), extended to today
  assert.deepEqual(
    oneMonth.map((p) => p.value),
    [130_00, 140_00, 140_00],
  );
  assert.equal(oneMonth[0].day, dayNumber('2026-02-15'));
  assert.equal(seriesChange(oneMonth).delta, 10_00);
  const all = sliceSeries(series, 'ALL', '2026-03-01');
  assert.equal(all.length, 4);
  const single = sliceSeries([{ day: dayNumber('2026-03-01'), value: 5 }], '1M', '2026-03-01');
  assert.equal(single.length, 2);
});

test('the big chart ends at the last entry instead of a new month with nothing entered', () => {
  const series = buildSeries(snaps, accounts, cats, { signed: true });
  // Last entry Mar 1; it's now Apr 1 and nothing is entered for April.
  const all = sliceSeries(series, 'ALL', '2026-04-01', { toToday: false });
  assert.equal(all[all.length - 1].day, dayNumber('2026-03-01'));
  assert.ok(!all[all.length - 1].carried);
  // Small charts still run flat to today, marked as carried so dragging skips it.
  const small = sliceSeries(series, 'ALL', '2026-04-01');
  assert.equal(small[small.length - 1].day, dayNumber('2026-04-01'));
  assert.equal(small[small.length - 1].carried, true);
  // The range start is carried too.
  const threeMonths = sliceSeries(series, '3M', '2026-04-01', { toToday: false });
  assert.equal(threeMonths[0].carried, true);
  assert.equal(threeMonths[0].rangeStart, true);
  // A range with nothing entered in it still shows a flat line to today.
  const quiet = sliceSeries(series, '1M', '2026-05-15', { toToday: false });
  assert.deepEqual(quiet.map((p) => p.value), [140_00, 140_00]);
  assert.ok(quiet.every((p) => p.carried));
  // One entry still draws a line, ending on that entry.
  const one = sliceSeries([{ day: dayNumber('2026-03-01'), value: 5 }], 'ALL', '2026-04-01', { toToday: false });
  assert.equal(one.length, 2);
  assert.equal(one[1].day, dayNumber('2026-03-01'));
});

const spendCats: SpendCategory[] = [
  { id: 'rent', name: 'Rent', group: 'recurring', order: 0, hidden: false },
  { id: 'food', name: 'Groceries', group: 'variable', order: 0, hidden: false },
  { id: 'old', name: 'Old', group: 'variable', order: 1, hidden: true },
  { id: 'pay', name: 'Paycheck', group: 'income', order: 0, hidden: false },
];

test('spending summaries', () => {
  const data = {
    spendCategories: spendCats,
    spend: {
      '2026-04': { rent: 1000_00, food: 319_91, pay: 3706_14 },
      '2026-05': { rent: 1000_00, old: 50_00, pay: 3706_14 },
    },
  };
  const y = yearSummary(data, 2026);
  assert.equal(y.months[3].expenses, 1319_91);
  assert.equal(y.months[3].net, 2386_23);
  assert.equal(y.monthsWithData, 2);
  assert.equal(y.net, 3706_14 * 2 - 1319_91 - 1050_00);
  const top = categoryTotals(data, 2026, ['recurring', 'variable']);
  assert.equal(top[0].category.id, 'rent');
  assert.deepEqual(
    categoriesForMonth(spendCats, data.spend['2026-05'], 'variable').map((c) => c.id),
    ['food', 'old'],
  );
  assert.deepEqual(
    categoriesForMonth(spendCats, data.spend['2026-04'], 'variable').map((c) => c.id),
    ['food'],
  );
});

test('per-account series', () => {
  const snap = (id: string, accountId: string, date: string, value: number, createdAt: number) => ({
    id,
    accountId,
    date,
    value,
    createdAt,
  });
  const map = seriesByAccount([
    snap('1', 'a', '2026-01-01', 100, 1),
    snap('2', 'b', '2026-01-01', 50, 2),
    snap('3', 'a', '2026-02-01', 120, 3),
    snap('4', 'a', '2026-02-01', 130, 4),
  ]);
  assert.deepEqual(
    map.get('a')!.map((p) => p.value),
    [100, 130],
  );
  assert.equal(map.get('b')!.length, 1);
  assert.equal(map.get('c'), undefined);
});

test('a month without income entered yet does not count against savings', () => {
  const data = emptyData();
  data.spend = {
    '2026-01': { rent: 1_250_00, groceries: 300_00, 'paycheck-1': 2_000_00 },
    '2026-02': { rent: 1_250_00, groceries: 250_00, 'paycheck-1': 2_000_00 },
    // March so far: rent is in, the paycheck isn't.
    '2026-03': { rent: 1_250_00 },
  };
  const y = yearSummary(data, 2026);
  const earned = earnedTotals(y.months);
  assert.deepEqual(earned, { income: 4_000_00, expenses: 3_050_00, net: 950_00 });
  assert.equal(y.savingsRate, 950_00 / 4_000_00);
  // Spending still counts every month.
  assert.equal(y.expenses, 4_300_00);
  assert.equal(earnedTotals(yearSummary(data, 2025).months).income, 0);
  assert.equal(yearSummary(data, 2025).savingsRate, null);
});

test('the old Invested group is dropped and its money counts as saved', () => {
  const old = {
    version: 3,
    spendCategories: [
      { id: 'rent', name: 'Rent', group: 'recurring', order: 0, hidden: false },
      { id: 'brokerage', name: 'Brokerage', group: 'invest', order: 0, hidden: false },
      { id: 'pay', name: 'Pay', group: 'income', order: 0, hidden: false },
    ],
    spend: {
      '2026-01': { rent: 125000, brokerage: 20000, pay: 370600 },
      '2026-02': { brokerage: 5000 },
    },
  };
  const migrated = migrate(old);
  assert.equal(migrated.version, DATA_VERSION);
  assert.deepEqual(migrated.spendCategories.map((c) => c.id), ['rent', 'pay']);
  // A month that only had investing is left empty.
  assert.deepEqual(migrated.spend, { '2026-01': { rent: 125000, pay: 370600 } });
  // Saved is still income minus spending, the same total as before.
  const year = yearSummary(migrated, 2026);
  assert.equal(year.net, 245600);
  assert.equal(year.monthsWithData, 1);
  // New data has no Invested group, and it isn't added back.
  assert.ok(!migrate(null).spendCategories.some((c) => (c.group as string) === 'invest'));
  assert.deepEqual(migrate({ version: 1, spendCategories: old.spendCategories.slice(0, 1) }).spendCategories.map((c) => c.id), ['rent']);
});

test('Retirement accounts move into Investments', () => {
  const cats = [
    { id: 'cash', name: 'Cash', kind: 'asset', order: 0 },
    { id: 'investments', name: 'Investments', kind: 'asset', order: 1 },
    { id: 'retirement', name: 'Retirement', kind: 'asset', order: 2 },
  ];
  const accounts = [
    { id: 'a', name: '401(k)', categoryId: 'retirement', createdAt: 0 },
    { id: 'b', name: 'Checking', categoryId: 'cash', createdAt: 0 },
  ];
  const snapshots = [{ id: 's', accountId: 'a', date: '2026-10-01', value: 5000_00, createdAt: 0 }];
  const migrated = migrate({ version: 2, nwCategories: cats, accounts, snapshots });
  assert.deepEqual(migrated.nwCategories.map((c) => c.id), ['cash', 'investments']);
  assert.deepEqual(migrated.accounts.map((a) => a.categoryId), ['investments', 'cash']);
  assert.equal(migrated.snapshots.length, 1);
  // If Investments was removed, Retirement takes its place.
  const noInvest = migrate({ version: 2, nwCategories: cats.filter((c) => c.id !== 'investments'), accounts });
  assert.deepEqual(noInvest.nwCategories.map((c) => c.name), ['Cash', 'Investments']);
  assert.equal(noInvest.accounts[0].categoryId, 'investments');
  assert.ok(!emptyData().nwCategories.some((c) => c.id === 'retirement'));
});

test('two updates on the same day both show on the chart', () => {
  const at = (h: number, m = 0) => new Date(2026, 10, 1, h, m).getTime();
  const sameDay: Snapshot[] = [
    { id: '1', accountId: 'a', date: '2026-10-31', value: 90_00, createdAt: at(9) - 86_400_000 },
    { id: '2', accountId: 'a', date: '2026-11-01', value: 100_00, createdAt: at(9) },
    { id: '3', accountId: 'a', date: '2026-11-01', value: 104_00, createdAt: at(14, 5) },
  ];
  const series = buildSeries(sameDay, accounts, cats, { signed: true });
  assert.deepEqual(
    series.map((p) => p.value),
    [90_00, 100_00, 104_00],
  );
  const day = dayNumber('2026-11-01');
  assert.deepEqual(
    series.map((p) => p.day),
    [day - 1, day, day + 0.5],
  );
  assert.equal(series[0].at, undefined);
  assert.equal(series[2].at, at(14, 5));
  assert.equal(keyFromDayNumber(series[2].day), '2026-11-01');

  // Day one with two updates draws a line from the first to the second, not a flat one.
  const today = sliceSeries(buildSeries(sameDay.slice(1), accounts, cats), '1M', '2026-11-01');
  assert.deepEqual(
    today.map((p) => p.value),
    [100_00, 104_00],
  );
});

test('entries saved together count as one update', () => {
  // Update Balances saves every account within milliseconds: one point, not a step per account.
  const t = new Date(2026, 10, 1, 9).getTime();
  const batch: Snapshot[] = [
    { id: '1', accountId: 'a', date: '2026-11-01', value: 100_00, createdAt: t },
    { id: '2', accountId: 'b', date: '2026-11-01', value: 30_00, createdAt: t + 1 },
    { id: '3', accountId: 'a', date: '2026-11-01', value: 120_00, createdAt: t + 3_600_000 },
  ];
  const series = buildSeries(batch, accounts, cats, { signed: true });
  assert.deepEqual(
    series.map((p) => p.value),
    [70_00, 90_00],
  );
});

test('quick repeat entries for one account each show on the chart', () => {
  // Three balances typed in a row on one account, seconds apart: a line that climbs, not a flat one.
  const t = new Date(2026, 10, 2, 22, 10).getTime();
  const quick: Snapshot[] = [
    { id: '1', accountId: 'a', date: '2026-11-02', value: 45_088_00, createdAt: t },
    { id: '2', accountId: 'a', date: '2026-11-02', value: 46_855_00, createdAt: t + 15_000 },
    { id: '3', accountId: 'a', date: '2026-11-02', value: 55_000_00, createdAt: t + 30_000 },
  ];
  const series = buildSeries(quick, accounts, cats, { include: (x) => x.id === 'a' });
  assert.deepEqual(
    series.map((p) => p.value),
    [45_088_00, 46_855_00, 55_000_00],
  );
  const shown = sliceSeries(series, '6M', '2026-11-02');
  assert.deepEqual(
    shown.map((p) => p.value),
    [45_088_00, 46_855_00, 55_000_00],
  );
  assert.equal(updatesByAccount(quick).get('a')?.length, 3);
});

test('a backdated entry on a busy day has no time of day', () => {
  const later = new Date(2026, 10, 5, 9).getTime();
  const backdated: Snapshot[] = [
    { id: '1', accountId: 'a', date: '2026-11-01', value: 100_00, createdAt: new Date(2026, 10, 1, 9).getTime() },
    { id: '2', accountId: 'a', date: '2026-11-01', value: 104_00, createdAt: later },
  ];
  const series = buildSeries(backdated, accounts, cats);
  assert.equal(series.length, 2);
  assert.notEqual(series[0].at, undefined);
  assert.equal(series[1].at, undefined);
});

test('account sparklines show each update, Insights keeps one point a day', () => {
  const t = new Date(2026, 10, 1, 9).getTime();
  const two: Snapshot[] = [
    { id: '1', accountId: 'a', date: '2026-11-01', value: 100_00, createdAt: t },
    { id: '2', accountId: 'a', date: '2026-11-01', value: 104_00, createdAt: t + 3_600_000 },
  ];
  assert.deepEqual(
    updatesByAccount(two).get('a')!.map((p) => p.value),
    [100_00, 104_00],
  );
  assert.deepEqual(
    seriesByAccount(two).get('a')!.map((p) => p.value),
    [104_00],
  );
});

test('a range longer than the history starts at the first entry', () => {
  const series = [
    { day: dayNumber('2026-11-08'), value: 170_000_00 },
    { day: dayNumber('2026-11-12'), value: 174_000_00 },
  ];
  const sliced = sliceSeries(series, '1M', '2026-11-13');
  assert.equal(sliced[0].day, dayNumber('2026-11-08'));
  assert.equal(sliced[sliced.length - 1].day, dayNumber('2026-11-13'));
});

test('gridlines on round values that cover the line', () => {
  assert.deepEqual(valueTicks(45_088_00, 55_000_00), [45_000_00, 47_500_00, 50_000_00, 52_500_00, 55_000_00]);
  assert.deepEqual(valueTicks(0, 170_579_00), [0, 50_000_00, 100_000_00, 150_000_00, 200_000_00]);
  const flat = valueTicks(5_000_00, 5_000_00);
  assert.ok(flat[0] < 5_000_00 && flat[flat.length - 1] > 5_000_00);
});

test('migrate: growth saved as "on top of inflation" becomes the full yearly figure', () => {
  // The old default, 4% on top of 3% inflation, is the new default: 7% a year.
  assert.deepEqual(migrate({ version: 5, settings: { outlook: { inflation: 0.03, growth: 0.04 } } }).settings.outlook, {
    inflation: 0.03,
    yearlyGrowth: 0.07,
    growth: 0.04,
  });
  // A changed one has its own inflation added back, and a typed monthly amount is kept.
  assert.deepEqual(
    migrate({ version: 5, settings: { outlook: { inflation: 0.025, growth: 0.05, monthly: 2_000_00 } } }).settings.outlook,
    { inflation: 0.025, yearlyGrowth: 0.075, growth: 0.05, monthly: 2_000_00 },
  );
  // Already the new kind: left alone, even if an older version wrote its own `growth` beside it.
  assert.deepEqual(
    migrate({ version: 5, settings: { outlook: { inflation: 0.03, yearlyGrowth: 0.09, growth: 0.04 } } }).settings.outlook,
    { inflation: 0.03, yearlyGrowth: 0.09, growth: 0.06 },
  );
  // Nothing saved: the defaults.
  assert.deepEqual(migrate({ version: 5 }).settings.outlook, { inflation: 0.03, yearlyGrowth: 0.07, growth: 0.04 });
  // The old top of the stepper, 10% on top of 3%, is 13%: inside what the stepper shows now.
  assert.equal(migrate({ version: 5, settings: { outlook: { inflation: 0.03, growth: 0.1 } } }).settings.outlook.yearlyGrowth, 0.13);
  // The most the old steppers could save, 10% on top of 10%, still converts exactly.
  assert.equal(migrate({ version: 5, settings: { outlook: { inflation: 0.1, growth: 0.1 } } }).settings.outlook.yearlyGrowth, 0.2);
  // Past the top, it stops at the top; anything odd lands on a half percent.
  assert.equal(migrate({ version: 5, settings: { outlook: { inflation: 0.03, yearlyGrowth: 0.4 } } }).settings.outlook.yearlyGrowth, 0.2);
  // From a damaged file, a rate that isn't a number counts as missing, and so does a pace that isn't one.
  const odd = (outlook: unknown) => migrate({ version: 5, settings: { outlook } }).settings.outlook;
  assert.deepEqual(odd({ inflation: 0.03, yearlyGrowth: null }), { inflation: 0.03, yearlyGrowth: 0.07, growth: 0.04 });
  assert.deepEqual(odd({ inflation: null, yearlyGrowth: 0.09 }), { inflation: 0.03, yearlyGrowth: 0.09, growth: 0.06 });
  assert.deepEqual(odd({ inflation: '0.03', growth: 0.04 }), { inflation: 0.03, yearlyGrowth: 0.07, growth: 0.04 });
  assert.deepEqual(odd({ yearlyGrowth: 'x', growth: 0.05, monthly: '500' }), { inflation: 0.03, yearlyGrowth: 0.08, growth: 0.05 });
  assert.deepEqual(odd('nonsense'), { inflation: 0.03, yearlyGrowth: 0.07, growth: 0.04 });
  assert.equal(migrate({ version: 5, settings: { outlook: { inflation: 0.031, yearlyGrowth: 0.0712 } } }).settings.outlook.yearlyGrowth, 0.07);
  assert.equal(migrate({ version: 5, settings: { outlook: { inflation: 0.031, yearlyGrowth: 0.07 } } }).settings.outlook.inflation, 0.03);
  // Converting twice changes nothing more.
  const once = migrate({ version: 5, settings: { outlook: { inflation: 0.03, growth: 0.04 } } });
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(once))).settings.outlook, once.settings.outlook);
});

test('month rows: a hidden row being typed in stays', () => {
  const cats = [{ id: 'old', name: 'Old', group: 'variable' as const, order: 0, hidden: true }];
  assert.deepEqual(categoriesForMonth(cats, {}, 'variable').length, 0);
  assert.deepEqual(categoriesForMonth(cats, {}, 'variable', new Set(['old'])).length, 1);
});

test('two categories with one name fold into one, keeping the past amounts', () => {
  const data = {
    spendCategories: [
      { id: 'travel', name: 'Travel', group: 'variable' as const, order: 7, hidden: true },
      { id: 'new', name: 'travel ', group: 'variable' as const, order: 9, hidden: false },
      { id: 'rent', name: 'Rent', group: 'recurring' as const, order: 0, hidden: false },
    ],
    spend: { '2026-04': { travel: 850_00, rent: 1800_00 }, '2026-11': { new: 300_00 }, '2026-07': { travel: 100_00, new: 50_00 } },
  };
  const out = mergeSameNames(data)!;
  assert.deepEqual(out.spendCategories.map((c) => [c.id, c.hidden]), [['travel', false], ['rent', false]]);
  assert.deepEqual(out.spend['2026-04'], { travel: 850_00, rent: 1800_00 });
  assert.deepEqual(out.spend['2026-11'], { travel: 300_00 });
  assert.equal(out.spend['2026-07'].travel, 150_00);
  assert.equal(mergeSameNames(out), null);
});

test('goal numbers never round up to a goal that isn’t met', () => {
  assert.equal(goalPercent(27097 / 68428, 0.4), '39.6%'); // same as the Spending page, not "40%"
  assert.equal(goalPercent(0.3996, 0.4), '39.9%');
  assert.equal(goalPercent(0.3999, 0.4), '39.9%');
  assert.equal(goalPercent(0.4, 0.4), '40%');
  assert.equal(goalPercent(0.40004, 0.4), '40%');
  assert.equal(goalPercent(0.4), '40%');
  assert.equal(goalPercent(0.57), '57%');
  assert.equal(goalPercent(0.29), '29%');
  assert.equal(goalPercent(-0.051), '−5.1%');
  assert.equal(neededPercent(0.432), '44%');
  assert.equal(neededPercent(0.44), '44%');
  assert.equal(dollarsUp(40), 100);
  assert.equal(dollarsUp(200000), 200000);
  assert.equal(dollarsDown(199960), 199900);
});
