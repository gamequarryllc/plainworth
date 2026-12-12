/**
 * The name people can add in Settings, which shows as "Alex’s Net Worth" above
 * the balance and goes on images they share.
 */

/** Longest name the Settings field takes. */
export const NAME_MAX = 30;

export function cleanName(name: string | undefined): string {
  return (name ?? '').trim().replace(/\s+/g, ' ');
}

/** "Alex" → "Alex’s", "James" → "James’". */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`;
}

/**
 * The small line above the balance on Net Worth: "Alex’s Net Worth", or
 * nothing without a name (the tab itself says Net Worth).
 */
export function netWorthLabel(name: string | undefined): string | undefined {
  const full = cleanName(name);
  return full ? `${possessive(full)} Net Worth` : undefined;
}
