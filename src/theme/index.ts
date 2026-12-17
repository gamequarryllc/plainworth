import { Platform, useColorScheme, useWindowDimensions } from 'react-native';

/**
 * Colors follow Apple's system palette so the app sits naturally next to
 * Settings, Wallet and Stocks, in light and dark mode.
 */
const light = {
  background: '#F2F2F7',
  card: '#FFFFFF',
  /** The bottom tab bar: solid, docked to the screen's bottom edge. */
  tabBar: '#FFFFFF',
  tabBarLine: 'rgba(60,60,67,0.29)',
  cardPressed: '#E5E5EA',
  text: '#000000',
  secondary: 'rgba(60,60,67,0.6)',
  tertiary: 'rgba(60,60,67,0.3)',
  separator: 'rgba(60,60,67,0.29)',
  fill: 'rgba(118,118,128,0.12)',
  fillStrong: 'rgba(118,118,128,0.2)',
  tint: '#007AFF',
  up: '#34C759',
  down: '#FF3B30',
  warning: '#FF9500',
  chartGrid: 'rgba(60,60,67,0.18)',
  bar: '#007AFF',
  invest: '#AF52DE',
  barMuted: 'rgba(0,122,255,0.3)',
};

const dark: typeof light = {
  background: '#000000',
  card: '#1C1C1E',
  tabBar: '#252527',
  tabBarLine: 'transparent',
  cardPressed: '#2C2C2E',
  text: '#FFFFFF',
  secondary: 'rgba(235,235,245,0.6)',
  tertiary: 'rgba(235,235,245,0.3)',
  separator: 'rgba(84,84,88,0.65)',
  fill: 'rgba(118,118,128,0.24)',
  fillStrong: 'rgba(118,118,128,0.32)',
  tint: '#0A84FF',
  up: '#30D158',
  down: '#FF453A',
  warning: '#FF9F0A',
  chartGrid: 'rgba(235,235,245,0.18)',
  bar: '#0A84FF',
  invest: '#BF5AF2',
  barMuted: 'rgba(10,132,255,0.5)',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const fonts = {
  /** SF Pro Rounded on iOS, used for the big headline numbers. */
  rounded: Platform.select({ ios: 'ui-rounded', default: undefined }),
};

/**
 * iOS text styles at the "Medium" Dynamic Type size, one notch below the
 * default, so more of each screen fits without scrolling.
 */
export const type = {
  largeTitle: { fontSize: 33, lineHeight: 40, fontWeight: '700' as const },
  title1: { fontSize: 27, lineHeight: 33, fontWeight: '700' as const },
  title2: { fontSize: 21, lineHeight: 27, fontWeight: '700' as const },
  title3: { fontSize: 19, lineHeight: 24, fontWeight: '600' as const },
  headline: { fontSize: 16, lineHeight: 21, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 21, fontWeight: '400' as const },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '400' as const },
  subheadline: { fontSize: 14, lineHeight: 19, fontWeight: '400' as const },
  footnote: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const },
  caption: { fontSize: 11, lineHeight: 13, fontWeight: '400' as const },
};

export type TextVariant = keyof typeof type;

/** iOS 26 rounds and pads grouped lists more than earlier versions. */
const modernIOS = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26;

export const layout = {
  /** Where text starts from the edge of the screen. Lists run edge to edge, with rows indented by this much. */
  margin: 16,
  /** Corner radius for floating things like menus. Lists and cards are square. */
  radius: Platform.OS === 'android' ? 16 : Platform.OS === 'ios' && !modernIOS ? 10 : 26,
  rowHeight: Platform.OS === 'ios' && !modernIOS ? 44 : 46,
  /**
   * The widest a page's content gets. On an iPhone the page is narrower than
   * this, so it fills the screen; on an iPad or an unfolded phone the column
   * stays this wide, centered, so lines and charts don't stretch across.
   */
  readable: 700,
  /** Pages that allow it (Insights) put cards in two columns once the page is this wide (iPad landscape). */
  twoColumns: 1100,
  /** How wide a two-column page's content gets. */
  readableWide: 1200,
  /** A navigation bar's height with a regular (not large) title: taller on iPad. */
  navBar: Platform.OS === 'ios' && Platform.isPad ? 50 : 44,
};

/** How much bigger text and columns get on a big screen (iPad, unfolded phone). */
export const BIG_SCREEN_ZOOM = 1.2;

/**
 * 1 on a phone. On a big screen (a window at least 700 points both ways) the
 * app's text, columns and controls grow by BIG_SCREEN_ZOOM, so an iPad doesn't
 * look like a zoomed-out iPhone. A short wide window, like an unfolded iPhone Duo
 * on its side (about 950 x 670), keeps phone sizes so pages still fit its height.
 */
export function useZoom(): number {
  const { width, height } = useWindowDimensions();
  return Math.min(width, height) >= 700 ? BIG_SCREEN_ZOOM : 1;
}

/** A text field's type size, grown on a big screen like the rest of the text. */
export function useInputZoom() {
  return { fontSize: type.body.fontSize * useZoom() };
}
