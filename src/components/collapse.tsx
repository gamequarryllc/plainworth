import { createContext, useContext, useSyncExternalStore, type RefObject } from 'react';
import { Platform, StyleSheet, View, type HostInstance } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Text } from './text';

/**
 * The big number at the top of a page hands off to the navigation bar as it
 * scrolls away, like Stocks: the number fades as it slides under the bar,
 * and a small copy of it (with the page's name above) fades into the bar.
 * Scrolling back down reverses it. Everything follows the finger, nothing is
 * on a timer, so it feels attached to the scroll.
 */

export interface HeroInfo {
  label?: string;
  value: string;
}

/** The hero's latest label and value, read by the bar title without re-rendering the page. */
export interface HeroStore {
  get: () => HeroInfo | null;
  set: (info: HeroInfo | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createHeroStore(): HeroStore {
  let info: HeroInfo | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => info,
    set: (next) => {
      if (info?.label === next?.label && info?.value === next?.value) return;
      info = next;
      listeners.forEach((l) => l());
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export interface Collapse {
  /** The page's scroll position. On iOS it rests at -inset, since content starts under the bar. */
  offset: SharedValue<number>;
  /** How far the content starts below the top of the scroll view (the bar's height on iOS). */
  inset: number;
  /** Where the big number's text sits in the page, top and bottom. */
  heroTop: SharedValue<number>;
  heroBottom: SharedValue<number>;
  contentRef: RefObject<HostInstance | null>;
  store: HeroStore;
}

export const CollapseContext = createContext<Collapse | null>(null);

export function useCollapse(): Collapse | null {
  return useContext(CollapseContext);
}

/** iOS starts content under a translucent bar, so the resting scroll position is below zero. */
export function restingInset(safeTop: number): number {
  return Platform.OS === 'ios' ? safeTop + NAV_BAR : 0;
}
const NAV_BAR = 44;

/** How far past the number the hand-off takes, in points of scrolling. */
const HANDOFF = 18;

/** Fades the big number as it slides under the bar. */
export function useHeroFade(collapse: Collapse | null) {
  return useAnimatedStyle(() => {
    if (!collapse || collapse.heroBottom.value <= 0) return { opacity: 1 };
    const scrolled = collapse.offset.value + collapse.inset;
    const top = collapse.heroTop.value;
    const bottom = collapse.heroBottom.value;
    return {
      opacity: interpolate(scrolled, [top - 6, bottom], [1, 0], Extrapolation.CLAMP),
    };
  });
}

/** 0 while the big number is in view, 1 once it has gone under the bar. */
function useProgress(collapse: Collapse) {
  return (scrolled: number) => {
    'worklet';
    const bottom = collapse.heroBottom.value;
    if (bottom <= 0) return 0;
    const start = bottom - 10;
    return interpolate(scrolled, [start, start + HANDOFF], [0, 1], Extrapolation.CLAMP);
  };
}

/**
 * The navigation bar's title. With nothing scrolled it's the page's own title
 * (or nothing, like on Net Worth); once the big number is gone it's the
 * page's name in small gray with the number under it.
 */
export function CompactTitle({ collapse, title, label }: { collapse: Collapse; title?: string; label?: string }) {
  const hero = useSyncExternalStore(collapse.store.subscribe, collapse.store.get, collapse.store.get);
  const progress = useProgress(collapse);
  const plain = useAnimatedStyle(() => {
    const p = progress(collapse.offset.value + collapse.inset);
    return { opacity: 1 - p, transform: [{ translateY: -6 * p }] };
  });
  const compact = useAnimatedStyle(() => {
    const p = progress(collapse.offset.value + collapse.inset);
    return { opacity: p, transform: [{ translateY: 8 * (1 - p) }] };
  });
  const top = title || hero?.label || label;
  return (
    <View style={styles.wrap} pointerEvents="none">
      {hero ? (
        <Animated.View style={[styles.stack, compact]}>
          {top ? (
            <Text variant="caption" color="secondary" weight="600" numberOfLines={1} style={styles.small}>
              {top}
            </Text>
          ) : null}
          <Text variant="headline" rounded tabular numberOfLines={1} style={styles.value}>
            {hero.value}
          </Text>
        </Animated.View>
      ) : null}
      {title ? (
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, hero ? plain : null]}>
          <Text variant="headline" weight="600" numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    minWidth: 180,
    maxWidth: 240,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stack: {
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: {
    lineHeight: 14,
  },
  value: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
  },
  title: {
    fontSize: 17,
    lineHeight: 22,
  },
});
