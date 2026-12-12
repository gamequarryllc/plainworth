/**
 * What's New: a short sheet shown once after an update that brings something
 * worth telling people about. Only versions listed in RELEASES have one; a
 * version left out (a small fix) shows nothing. A fresh install never sees it,
 * since the first-open pages already show what Plainworth does.
 */
import type { SFSymbol } from 'sf-symbols-typescript';

export interface WhatsNewItem {
  icon: SFSymbol;
  title: string;
  /** One short line. */
  text: string;
  /** Shows the PRO capsule. */
  pro?: boolean;
}

export interface WhatsNewRelease {
  version: string;
  items: WhatsNewItem[];
}

/** Newest first. Keep each to 3 or 4 items with one short line each. */
export const RELEASES: WhatsNewRelease[] = [
  {
    version: '1.2.4',
    items: [
      {
        icon: 'chart.bar.xaxis',
        title: 'Monthly Change',
        text: 'How much your net worth moved this month, at the top of Insights.',
        pro: true,
      },
      {
        icon: 'flag.checkered',
        title: 'Milestones and Debt-Free',
        text: 'The round numbers you’ve passed, and when your debts will be gone.',
        pro: true,
      },
      {
        icon: 'arrow.up.arrow.down',
        title: 'Biggest Movers',
        text: 'The accounts that moved your net worth most this year.',
        pro: true,
      },
      {
        icon: 'switch.2',
        title: 'Show only what you use',
        text: 'Track only Net Worth or only Spending. Change it in Settings.',
      },
    ],
  },
];

/** "1.2.4" → [1, 2, 4]. Anything that isn't a number counts as 0. */
function parts(version: string): number[] {
  return version.split('.').map((p) => Number.parseInt(p, 10) || 0);
}

/** Negative when a is older than b, 0 when the same, positive when newer. */
export function compareVersions(a: string, b: string): number {
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * What to show when the app opens on `current`, having last opened on
 * `lastSeen` (null when this phone has never recorded one). The newest release
 * that came after `lastSeen`, up to and including `current`, so someone who
 * skips a version still sees the newest notes. Null when there's nothing new,
 * on a fresh install, or on the same version as before.
 */
export function releaseToShow(
  current: string,
  lastSeen: string | null,
  { freshInstall, releases = RELEASES }: { freshInstall: boolean; releases?: WhatsNewRelease[] },
): WhatsNewRelease | null {
  if (!current || freshInstall) return null;
  if (lastSeen != null && compareVersions(current, lastSeen) <= 0) return null;
  return (
    releases.find(
      (r) => compareVersions(r.version, current) <= 0 && (lastSeen == null || compareVersions(r.version, lastSeen) > 0),
    ) ?? null
  );
}

/** The newest release notes, for the TestFlight row that shows them again. */
export function latestRelease(releases = RELEASES): WhatsNewRelease | null {
  return [...releases].sort((a, b) => compareVersions(b.version, a.version))[0] ?? null;
}
