import type { SFSymbol } from 'sf-symbols-typescript';

import { HAS_CLOUD_SYNC, HAS_WIDGETS } from './platform';

/**
 * Plainworth Pro. Tracking net worth and spending is always free; Pro adds the
 * extras on top. Early buyers pay once and keep Pro for good.
 */
export type ProFeature = 'insights' | 'widgets' | 'chart-values' | 'export' | 'sync' | 'profiles';

const ALL_FEATURES: { key: ProFeature; icon: SFSymbol; title: string; text: string }[] = [
  {
    key: 'insights',
    icon: 'chart.bar.xaxis',
    title: 'Insights',
    text: 'Where your net worth is headed, your debt-free date, milestones, monthly change, biggest movers and where your money goes.',
  },
  {
    key: 'widgets',
    icon: 'square.grid.2x2',
    title: 'Home Screen Widgets',
    text: 'Your net worth, goal and spending on your Home Screen, without opening the app.',
  },
  {
    key: 'chart-values',
    icon: 'hand.draw',
    title: 'Exact Values on Every Range',
    text: 'Drag across a chart to read any past balance, not just on All.',
  },
  {
    key: 'export',
    icon: 'tablecells',
    title: 'Export to Excel',
    text: 'Every balance and every month of spending in one spreadsheet.',
  },
  {
    key: 'sync',
    icon: 'icloud',
    title: 'Sync with iCloud',
    text: 'The same data on all your devices, through your own private iCloud. Off unless you turn it on.',
  },
  {
    key: 'profiles',
    icon: 'person.2',
    title: 'Profiles',
    text: 'Separate accounts, spending and Insights for a child, a partner or a business.',
  },
];

/** What Pro adds on this phone: Android has no widgets (yet) and no iCloud. */
export const PRO_FEATURES = ALL_FEATURES.filter(
  (f) => (f.key !== 'widgets' || HAS_WIDGETS) && (f.key !== 'sync' || HAS_CLOUD_SYNC),
);

/**
 * The launch price for lifetime Pro, shown until the App Store's own price (in
 * the buyer's currency) has loaded, and in Expo Go.
 */
export const LIFETIME_PRICE = '$14.99';
