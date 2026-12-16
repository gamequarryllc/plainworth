import { useEffect, type ReactNode, type RefObject } from 'react';
import { StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useZoom } from '@/theme';

/**
 * The widest a full-screen set of swipe pages gets (first-open pages, What's
 * New). On an iPhone that's the whole screen; on an iPad or an unfolded phone
 * the pages stay this wide in the middle, the way Apple's own welcome screens do.
 */
export const PAGER_MAX = 560;

/**
 * The width of one swipe page. When the window changes size (an iPad turned,
 * a phone unfolded, a window resized) the pager is moved back to the page it
 * was on, since the old offset no longer lines up.
 */
export function usePagerWidth(pager: RefObject<ScrollViewInstance | null>, page: number): number {
  const { left, right } = useSafeAreaInsets();
  // Less anything the system keeps along a side (the folded iPhone Duo's bar).
  const width = Math.min(useWindowDimensions().width - left - right, PAGER_MAX * useZoom());
  useEffect(() => {
    pager.current?.scrollTo({ x: page * width, animated: false });
    // Only when the size changes; page turns scroll themselves.
  }, [width]); // eslint-disable-line react-hooks/exhaustive-deps
  return width;
}

/** The centered column the pages, dots and button sit in. */
export function PagerColumn({ width, children }: { width: number; children: ReactNode }) {
  const { left, right } = useSafeAreaInsets();
  return <View style={[styles.column, { width, marginLeft: left, marginRight: right }]}>{children}</View>;
}

const styles = StyleSheet.create({
  column: { flex: 1, alignSelf: 'center' },
});
