/**
 * The name people can add in Settings, which shows in the page titles
 * ("Sam’s Net Worth", "Sam’s Spending") and goes on images they share.
 */

/** Longest name the Settings field takes. */
export const NAME_MAX = 30;

export function cleanName(name: string | undefined): string {
  return (name ?? '').trim().replace(/\s+/g, ' ');
}

/** "Sam" → "Sam’s", "James" → "James’". */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`;
}

/**
 * "Sam’s Net Worth" with a name set, or undefined without one.
 */
export function netWorthLabel(name: string | undefined): string | undefined {
  const full = cleanName(name);
  return full ? `${possessive(full)} Net Worth` : undefined;
}

/**
 * The big title on a tab's page: "Sam’s Net Worth" / "Sam’s Spending" with
 * a name set, otherwise just "Net Worth" / "Spending". Both tabs use this so
 * they always read the same way.
 */
export function pageTitle(page: 'Net Worth' | 'Spending', name: string | undefined): string {
  const full = cleanName(name);
  return full ? `${possessive(full)} ${page}` : page;
}
