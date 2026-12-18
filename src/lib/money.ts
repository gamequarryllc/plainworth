import type { Cents } from './types';

const MINUS = '−';
const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK']);
const formatters = new Map<string, Intl.NumberFormat>();

/** Digits after the decimal point for a currency: 2, or 0 for yen and the like. */
export function currencyDecimals(currency: string): number {
  return ZERO_DECIMAL.has(currency) ? 0 : 2;
}

function formatter(currency: string, decimals: number): Intl.NumberFormat | null {
  const key = `${currency}:${decimals}`;
  let f = formatters.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    } catch {
      return null;
    }
    formatters.set(key, f);
  }
  return f;
}

function groupDigits(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Absolute value formatted with the currency symbol, e.g. "$1,234.56". */
function formatAbs(cents: Cents, currency: string, decimals: number): string {
  const value = Math.abs(cents) / 100;
  const f = formatter(currency, decimals);
  if (f) return f.format(value);
  const [int, frac] = value.toFixed(decimals).split('.');
  return `${currencySymbol(currency)}${groupDigits(int)}${frac ? `.${frac}` : ''}`;
}

export interface MoneyOptions {
  /** Always show a leading + or − sign (for changes). */
  signed?: boolean;
  /** Drop the cents. */
  whole?: boolean;
  /** Short form for tight spaces, e.g. "$12.4K". */
  compact?: boolean;
}

export function formatMoney(cents: Cents, currency: string, opts: MoneyOptions = {}): string {
  const compact = !!opts.compact && Math.abs(cents) >= 100_000;
  const decimals = opts.whole ? 0 : currencyDecimals(currency);
  const body = compact
    ? currencySymbol(currency) + compactNumber(Math.abs(cents) / 100)
    : formatAbs(cents, currency, decimals);
  // An amount that shows as zero gets no sign: 40 cents over is "$0", not "−$0".
  if (!compact && showsAsZero(cents, decimals)) return body;
  if (opts.signed) return `${cents < 0 ? MINUS : '+'}${body}`;
  return cents < 0 ? `${MINUS}${body}` : body;
}

/** True when an amount rounds to zero at the digits it's shown with, e.g. 40 cents shown in whole dollars. */
export function showsAsZero(cents: Cents, decimals: number): boolean {
  return Math.round((Math.abs(cents) / 100) * 10 ** decimals) === 0;
}

/** Whether a whole-dollar change is worth a sign and a color: under 50 cents either way it isn't. */
export const roundsToZero = (cents: Cents) => showsAsZero(cents, 0);

/**
 * An amount for a narrow column: whole, unless that runs past `maxChars`, then
 * shortened ("$1.47M") so it's never cut off.
 */
export function fitMoney(cents: Cents, currency: string, maxChars: number, opts: { signed?: boolean } = {}): string {
  const full = formatMoney(cents, currency, { whole: true, signed: opts.signed });
  if (full.length <= maxChars || Math.abs(cents) < 100_000) return full;
  const sign = cents < 0 ? MINUS : opts.signed ? '+' : '';
  for (const digits of [2, 1, 0]) {
    const short = `${sign}${currencySymbol(currency)}${compactNumber(Math.abs(cents) / 100, digits)}`;
    if (short.length <= maxChars || digits === 0) return short;
  }
  return full;
}

/**
 * Labels for a chart's gridlines. Short ("$10K") when that tells them apart;
 * when the lines are close together ($10,000 to $10,030) it adds digits until
 * no two read the same.
 */
export function tickLabels(values: Cents[], currency: string): string[] {
  const symbol = currencySymbol(currency);
  const short = (digits: number) => (v: Cents) =>
    Math.abs(v) >= 100_000
      ? `${v < 0 ? MINUS : ''}${symbol}${compactNumber(Math.abs(v) / 100, digits)}`
      : formatMoney(v, currency, { whole: true });
  const tries: ((v: Cents) => string)[] = [
    short(1),
    short(2),
    (v) => formatMoney(v, currency, { whole: true }),
    (v) => formatMoney(v, currency),
  ];
  let labels: string[] = [];
  for (const format of tries) {
    labels = values.map(format);
    if (new Set(labels).size === labels.length) break;
  }
  return labels;
}

function compactNumber(value: number, digits = 1): string {
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, suffix] of units) {
    if (value >= size) {
      const n = value / size;
      // One decimal by default, and none from 100 up ("$150K"); more only when asked for.
      const shown = digits === 1 && n >= 100 ? String(Math.round(n)) : String(parseFloat(n.toFixed(digits)));
      return `${shown}${suffix}`;
    }
  }
  return String(Math.round(value));
}

const symbolCache = new Map<string, string>();

export function currencySymbol(currency: string): string {
  const cached = symbolCache.get(currency);
  if (cached) return cached;
  let symbol = currency;
  try {
    const parts = new Intl.NumberFormat('en-US', { style: 'currency', currency }).formatToParts(0);
    symbol = parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    symbol = currency === 'USD' ? '$' : currency;
  }
  symbolCache.set(currency, symbol);
  return symbol;
}

export function formatPercent(ratio: number, opts: { signed?: boolean } = {}): string {
  if (!Number.isFinite(ratio)) return '—';
  const pct = Math.abs(ratio * 100);
  const digits = pct >= 100 ? 0 : pct >= 10 ? 1 : 2;
  const body = `${pct.toFixed(digits)}%`;
  if (!opts.signed) return ratio < 0 ? `${MINUS}${body}` : body;
  return `${ratio < 0 ? MINUS : '+'}${body}`;
}

/**
 * How far along a goal is, to one decimal like the Spending page ("39.6%"),
 * dropped when it's ".0" ("40%"). It never rounds up onto or past a goal that
 * isn't met: 39.96% against 40% reads "39.9%", not "40%".
 */
export function goalPercent(ratio: number, goal?: number): string {
  if (!Number.isFinite(ratio)) return '—';
  let tenths = Math.round(ratio * 1000);
  if (goal != null && ratio < goal && tenths >= Math.round(goal * 1000)) tenths = Math.round(goal * 1000) - 1;
  const body = `${(Math.abs(tenths) / 10).toFixed(1).replace(/\.0$/, '')}%`;
  return tenths < 0 ? `${MINUS}${body}` : body;
}

/** A share still needed to reach a goal, rounded up so doing what it says is enough: 43.2% reads "44%". */
export function neededPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return '—';
  return `${Math.max(0, Math.ceil(ratio * 100 - 1e-6))}%`;
}

/** Cents rounded up to a whole dollar, for an amount still to go: 40 cents short shows "$1", not "$0". */
export const dollarsUp = (cents: Cents): Cents => Math.ceil(cents / 100) * 100;

/** Cents rounded down to a whole dollar, for a most-you-can-spend: staying under it is enough. */
export const dollarsDown = (cents: Cents): Cents => Math.floor(cents / 100) * 100;

/**
 * A part of a whole, like a category's share of spending: whole percents read
 * cleaner in a list than 53.0% beside 7.15%. A sliver that rounds to 0 shows as "<1%".
 */
export function sharePercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return '—';
  const pct = Math.round(ratio * 100);
  if (pct === 0 && ratio > 0) return '<1%';
  return `${pct}%`;
}

/**
 * The parts of one whole as whole percents that add up to exactly 100%
 * (largest remainder): 89.87, 5.55, 3.06 and 1.52 read 90, 6, 3 and 1, where
 * rounding each on its own gives 90, 6, 3 and 2 = 101%. Same order as `ratios`. A sliver that rounds to 0 shows as "<1%".
 */
export function sharePercents(ratios: number[]): string[] {
  const pcts = ratios.map((r) => (Number.isFinite(r) ? Math.max(0, r) * 100 : 0));
  const floors = pcts.map(Math.floor);
  const target = Math.round(pcts.reduce((a, b) => a + b, 0));
  let left = target - floors.reduce((a, b) => a + b, 0);
  const order = pcts.map((p, i) => i).sort((a, b) => pcts[b] - floors[b] - (pcts[a] - floors[a]));
  for (const i of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors.map((n, i) => (Number.isFinite(ratios[i]) ? (n === 0 && ratios[i] > 0 ? '<1%' : `${n}%`) : '—'));
}

/**
 * Parse what someone typed into an amount field. Accepts "1,234.56", "$45",
 * and simple sums like "120+45.50-10". Returns cents, or null when empty/invalid.
 */
export function parseAmount(text: string): Cents | null {
  const cleaned = text.replace(/−/g, '-').replace(/[^0-9.+\-]/g, '');
  if (!cleaned || !/\d/.test(cleaned)) return null;
  const terms = cleaned.match(/[+\-]?[^+\-]+/g);
  if (!terms) return null;
  let total = 0;
  for (const term of terms) {
    const sign = term.startsWith('-') ? -1 : 1;
    const num = term.replace(/^[+\-]/, '');
    if (!/^\d*\.?\d*$/.test(num) || num === '.' || num === '') continue;
    total += sign * Math.round(parseFloat(num) * 100);
  }
  return total;
}

/** A plain number (e.g. a quantity), or null when empty/invalid. */
export function parseNumber(text: string): number | null {
  const cleaned = text.replace(/[^0-9.]/g, '');
  if (!cleaned || !/\d/.test(cleaned)) return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Cents → plain editable text, e.g. 123450 → "1234.5", 4500 → "45". */
export function centsToInput(cents: Cents | null | undefined): string {
  if (cents == null) return '';
  const value = cents / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/**
 * Keep typing tidy for a decimal amount field: digits and one dot, at most two
 * decimals, thousands separators added as you type.
 */
export function formatTyping(raw: string, maxDecimals = 2): string {
  // In much of the world the number pad's decimal key is a comma. The field
  // groups thousands with commas itself, so a comma just typed is the one at
  // the very end: that one is the decimal point.
  let typed = raw;
  if (maxDecimals > 0 && typed.endsWith(',') && !typed.includes('.')) typed = `${typed.slice(0, -1)}.`;
  let s = typed.replace(/[^0-9.]/g, '');
  const dot = s.indexOf('.');
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '').slice(0, maxDecimals);
  const [int, frac] = s.split('.');
  // Past 12 digits (a trillion) it's a held key, not a balance: the extra digits are dropped.
  const intClean = int.replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS);
  const grouped = groupDigits(intClean);
  return frac !== undefined ? `${grouped || '0'}.${frac}` : grouped;
}

/**
 * Typing over a balance that's below zero. The number pad has no minus key, so
 * the only minus sign is the saved balance's own: it stays in front wherever
 * the digits are typed (even before it), and deleting it makes the amount positive.
 */
export function formatSignedTyping(raw: string): string {
  const body = formatTyping(raw);
  return /[-−]/.test(raw) ? `${MINUS}${body}` : body;
}

/** The most digits an amount can have before the decimal point. */
export const MAX_DIGITS = 12;

export const MASK = '••••••';

export const CURRENCIES: { code: string; name: string }[] = [
  { code: 'USD', name: 'US Dollar' },
  { code: 'CAD', name: 'Canadian Dollar' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British Pound' },
  { code: 'AUD', name: 'Australian Dollar' },
  { code: 'NZD', name: 'New Zealand Dollar' },
  { code: 'CHF', name: 'Swiss Franc' },
  { code: 'JPY', name: 'Japanese Yen' },
  { code: 'INR', name: 'Indian Rupee' },
  { code: 'MXN', name: 'Mexican Peso' },
  { code: 'SEK', name: 'Swedish Krona' },
  { code: 'NOK', name: 'Norwegian Krone' },
  { code: 'DKK', name: 'Danish Krone' },
  { code: 'SGD', name: 'Singapore Dollar' },
  { code: 'HKD', name: 'Hong Kong Dollar' },
  { code: 'ZAR', name: 'South African Rand' },
  { code: 'BRL', name: 'Brazilian Real' },
  { code: 'PLN', name: 'Polish Złoty' },
];
