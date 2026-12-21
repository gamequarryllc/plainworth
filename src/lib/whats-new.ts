/**
 * What's New: a short sheet shown once after an update that brings something
 * worth telling people about. Only versions listed in RELEASES have one; a
 * version left out (a small fix) shows nothing. A fresh install never sees it,
 * since the first-open pages already show what Plainworth does.
 */

/** The picture drawn above an item: the real card or setting, filled with the sample. */
export type WhatsNewPicture = 'monthly-change' | 'milestones' | 'debt-free' | 'movers' | 'where-it-went' | 'show-switches';

export interface WhatsNewItem {
  /** New: wasn't there before. Changed: works differently now. */
  kind: 'new' | 'changed';
  /** Where to find it, like "Insights › Net Worth". */
  where: string;
  title: string;
  /** What it does now, in one or two short sentences. No vague "improved". */
  text: string;
  picture: WhatsNewPicture;
  /** Shows the PRO capsule. */
  pro?: boolean;
}

export interface WhatsNewRelease {
  version: string;
  items: WhatsNewItem[];
}

/**
 * Newest first. Only for a version with a change people will notice; a fix-only
 * version gets no entry and shows nothing. One page per change, each with the
 * real thing pictured and what it does now.
 */
export const RELEASES: WhatsNewRelease[] = [
  {
    version: '1.2.9',
    items: [
      {
        kind: 'changed',
        where: 'Insights',
        title: 'A Cleaner Insights',
        text: 'A summary of where you stand at the top, and every chart in its own card, led by the number that matters most.',
        picture: 'monthly-change',
        pro: true,
      },
    ],
  },
  {
    version: '1.2.4',
    items: [
      {
        kind: 'new',
        where: 'Insights › Net Worth',
        title: 'Monthly Change',
        text: 'How much your net worth moved this month. Tap a month to see it, or show it as bars, a climb or a list.',
        picture: 'monthly-change',
        pro: true,
      },
      {
        kind: 'new',
        where: 'Insights › Net Worth',
        title: 'Milestones',
        text: 'Each round number you’ve reached, like $50K or $100K, how long it took, and the next one.',
        picture: 'milestones',
        pro: true,
      },
      {
        kind: 'new',
        where: 'Insights › Net Worth',
        title: 'Debt-Free',
        text: 'The month your debts will be paid off at the pace you’re paying them down.',
        picture: 'debt-free',
        pro: true,
      },
      {
        kind: 'new',
        where: 'Insights › Net Worth',
        title: 'Biggest Movers',
        text: 'The accounts that grew or dropped the most this year, each with its own chart.',
        picture: 'movers',
        pro: true,
      },
      {
        kind: 'changed',
        where: 'Insights › Spending',
        title: 'Where It Went',
        text: 'Every category on one ring, with its share and amount right below. Income works the same way.',
        picture: 'where-it-went',
        pro: true,
      },
      {
        kind: 'new',
        where: 'Settings › Show',
        title: 'Show only what you use',
        text: 'Only track net worth? Turn Spending off and its tab goes away. Your numbers stay.',
        picture: 'show-switches',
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

/**
 * The pages in the order this person sees them. With Pro, as written. Without,
 * the free changes come first, then the Pro ones (tagged PRO, each with a way
 * to see it in Pro), so the update leads with what they got.
 */
export function itemsFor(release: WhatsNewRelease, pro: boolean): WhatsNewItem[] {
  if (pro) return release.items;
  return [...release.items.filter((i) => !i.pro), ...release.items.filter((i) => i.pro)];
}

/** The newest release notes, for the TestFlight row that shows them again. */
export function latestRelease(releases = RELEASES): WhatsNewRelease | null {
  return [...releases].sort((a, b) => compareVersions(b.version, a.version))[0] ?? null;
}
