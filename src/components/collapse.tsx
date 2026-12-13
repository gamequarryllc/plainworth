import { createContext, useContext, type RefObject } from 'react';
import type { HostInstance, ScrollViewInstance } from 'react-native';
import { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

/**
 * The page header collapses the way Alex's reference app does: as the page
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

/** How fast the chart drifts up compared with the page (the page moves at 1). */
const DRIFT = 0.28;

/**
 * The chart and range buttons above the big number: they drift up slowly
 * and fade out as the number slides over them.
 */
export function useChartDrift(collapse: Collapse | null) {
  return useAnimatedStyle(() => {
    if (!collapse || collapse.heroTop.value <= 0) return { opacity: 1, transform: [{ translateY: 0 }] };
    const scrolled = Math.max(0, collapse.offset.value + collapse.inset.value);
    const top = collapse.heroTop.value;
    return {
      opacity: interpolate(scrolled, [top * 0.3, top * 0.92], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: scrolled * (1 - DRIFT) }],
    };
  });
}
