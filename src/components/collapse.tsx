import { createContext, useContext, type ReactNode, type RefObject } from 'react';
import { StyleSheet, type HostInstance, type ScrollViewInstance } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { layout } from '@/theme';

import { Text } from './text';

/**
 * The page header collapses the way the owner's reference app does: as the page
 * scrolls, the chart above the big number drifts up slowly and fades while
 * the number slides up over it, docks at the top, and shrinks into a slim
 * bar. Section headers then stick just under it while rows scroll beneath.
 * Everything follows the finger; scrolling back reverses it.
 */
export interface Collapse {
  /** The page's scroll position. On iOS it rests at -inset, since content starts under the bar. */
  offset: SharedValue<number>;
  /** How far the content starts below the top of the scroll view (the bar's height when content starts under it). */
  inset: SharedValue<number>;
  contentRef: RefObject<HostInstance | null>;
  /** Where the big number sits in the page (-1 until laid out). */
  heroTop: SharedValue<number>;
  /** Height of the docked number bar; sticky section headers pin just under it. */
  dock: SharedValue<number>;
}

export const CollapseContext = createContext<Collapse | null>(null);

export function useCollapse(): Collapse | null {
  return useContext(CollapseContext);
}

/** The page's scroll position and its scroll view, for something that pins itself, like Insights' Net Worth / Spending switch. */
export interface PageScroll {
  offset: SharedValue<number>;
  scrollRef: RefObject<ScrollViewInstance | null>;
}

export const PageScrollContext = createContext<PageScroll | null>(null);

export function usePageScroll(): PageScroll | null {
  return useContext(PageScrollContext);
}

/**
 * The chart and range buttons above the big number scroll with the page (no
 * drifting, so the number never slides over them) and fade as they go up
 * under the top bar.
 */
export function useChartDrift(collapse: Collapse | null) {
  return useAnimatedStyle(() => {
    if (!collapse || collapse.heroTop.value <= 0) return { opacity: 1 };
    const scrolled = Math.max(0, collapse.offset.value + collapse.inset.value);
    const top = collapse.heroTop.value;
    return { opacity: interpolate(scrolled, [top * 0.25, top * 0.9], [1, 0], Extrapolation.CLAMP) };
  });
}

/**
 * Wraps the chart above a collapsing page's big number (Net Worth, Spending,
 * accounts, categories), so every page fades it the same way.
 */
/** Space between the top buttons and the chart on a collapsing page. */
const CHART_TOP = 14;

export function CollapseChart({ title, children }: { title?: string; children: ReactNode }) {
  const collapse = useCollapse();
  const fade = useChartDrift(collapse);
  if (!collapse) return <>{children}</>;
  // A tab's big page name sits right under the top buttons, then the chart.
  // Without one, a little room under the buttons before the chart starts.
  return (
    <Animated.View style={[{ paddingTop: title ? TITLE_TOP : CHART_TOP }, fade]}>
      {title ? (
        <Text
          variant="largeTitle"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          accessibilityRole="header"
          style={styles.title}>
          {title}
        </Text>
      ) : null}
      {children}
    </Animated.View>
  );
}

const TITLE_TOP = 2;

const styles = StyleSheet.create({
  title: { paddingHorizontal: layout.margin, marginBottom: 10 },
});
