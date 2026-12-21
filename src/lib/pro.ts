import type { SFSymbol } from 'sf-symbols-typescript';

/**
 * Plainworth Pro. Tracking net worth and spending is always free; Pro adds the
 * extras on top. Early buyers pay once and keep Pro for good.
 */
export type ProFeature = 'insights' | 'widgets' | 'chart-values' | 'export' | 'sync' | 'profiles';

export const PRO_FEATURES: { key: ProFeature; icon: SFSymbol; title: string; text: string; /** A few words, for the Pro sheet. */ short: string }[] = [
  {
    key: 'insights',
    short: 'Every chart, every year',
    icon: 'chart.bar.xaxis',
    title: 'Insights',
    text: 'Where your net worth is headed, your debt-free date, milestones, monthly change, biggest movers and where your money goes.',
  },
  {
    key: 'widgets',
    short: 'Net worth at a glance',
    icon: 'square.grid.2x2',
    title: 'Home Screen Widgets',
    text: 'Your net worth, goal and spending on your Home Screen, without opening the app.',
  },
  {
    key: 'chart-values',
    short: 'Drag any chart, any range',
    icon: 'hand.draw',
    title: 'Exact Values on Every Range',
    text: 'Drag across a chart to read any past balance, not just on All.',
  },
  {
    key: 'export',
    short: 'Every balance in one sheet',
    icon: 'tablecells',
    title: 'Export to Excel',
    text: 'Every balance and every month of spending in one spreadsheet.',
  },
  {
    key: 'sync',
    short: 'Your own private iCloud',
    icon: 'icloud',
    title: 'Sync with iCloud',
    text: 'The same data on all your devices, through your own private iCloud. Off unless you turn it on.',
  },
  {
    key: 'profiles',
    short: 'A partner, a kid, a business',
    icon: 'person.2',
    title: 'Profiles',
    text: 'Separate accounts, spending and Insights for a child, a partner or a business.',
  },
];

/**
 * The launch price for lifetime Pro, shown until the App Store's own price (in
 * the buyer's currency) has loaded, and in Expo Go.
 */
export const LIFETIME_PRICE = '$14.99';
