import { createContext, useContext, type RefObject } from 'react';
import type { HostInstance, ScrollViewInstance } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

/**
 * The big number at the top of a page collapses as the page scrolls, like a
 * banking app's balance header: once it reaches the top it stays pinned
 * there, shrinking into a slim bar, while the chart and rows slide up
 * underneath it. Scrolling back down grows it again. It all follows the
 * finger, nothing is on a timer.
 */
export interface Collapse {
  /** The page's scroll position. On iOS it rests at -inset, since content starts under the bar. */
  offset: SharedValue<number>;
  /** How far the content starts below the top of the scroll view (the bar's height on iOS). */
  inset: number;
  contentRef: RefObject<HostInstance | null>;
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
