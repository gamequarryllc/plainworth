import type { ReactNode } from 'react';
import { StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { layout, useColors } from '@/theme';

import { useCollapse } from './collapse';
import { Text } from './text';

/** How small the number gets once collapsed (34 pt becomes about 22). */
const SMALL = 0.64;
const PAD_TOP = 2;
const PAD_BOTTOM = 10;
/** Room under the small number when collapsed. */
const COMPACT_BOTTOM = 8;

/**
 * The big number at the top of a screen with a caption underneath. On a
 * screen that collapses, it pins to the top once it gets there and shrinks
 * into a slim bar as you keep scrolling, while the chart and rows slide up
 * underneath it, the way a banking app's balance header does.
 */
export function Hero({ label, value, caption }: { label?: string; value: string; caption?: ReactNode }) {
  const c = useColors();
  const collapse = useCollapse();
  // Where the hero sits in the page, its full height, and the label's and number's heights.
  const top = useSharedValue(-1);
  const full = useSharedValue(0);
  const labelH = useSharedValue(0);
  const valueH = useSharedValue(0);

  // The hero is a direct child of the page's content, so its layout y is its place in the page.
  // (Layout ignores the pinning transform, so this stays right while pinned.)
  const measure = (e: LayoutChangeEvent) => {
    full.set(e.nativeEvent.layout.height);
    top.set(e.nativeEvent.layout.y);
  };

  // 0 = full size, 1 = collapsed. The hero shrinks by exactly as much as the
  // page scrolls, so whatever is under it stays touching its bottom edge.
  // (One derived value that reads every input directly, so it reruns on each scroll.)
  const offset = collapse?.offset;
  const inset = collapse?.inset ?? 0;
  const state = useDerivedValue(() => {
    const compact = PAD_TOP + valueH.value * SMALL + COMPACT_BOTTOM;
    if (!offset || top.value < 0) return { pinned: 0, p: 0, compact: full.value, full: full.value };
    const scrolled = offset.value + inset - top.value;
    const room = Math.max(1, full.value - compact);
    return {
      pinned: Math.max(0, scrolled),
      p: interpolate(scrolled, [0, room], [0, 1], Extrapolation.CLAMP),
      compact,
      full: full.value,
    };
  });

  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: state.value.pinned }] }));
  const backdrop = useAnimatedStyle(() => {
    const { p, compact, full: h } = state.value;
    return { height: h - (h - compact) * p };
  });
  const edge = useAnimatedStyle(() => ({ opacity: state.value.p >= 1 ? 1 : 0 }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(state.value.p, [0, 0.5], [1, 0], Extrapolation.CLAMP),
  }));
  const valueStyle = useAnimatedStyle(() => {
    const { p } = state.value;
    return {
      transform: [{ translateY: -labelH.value * p }, { scale: 1 - (1 - SMALL) * p }],
    };
  });
  const captionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(state.value.p, [0, 0.35], [1, 0], Extrapolation.CLAMP),
  }));

  const on = !!collapse;
  return (
    <Animated.View
      onLayout={on ? measure : undefined}
      pointerEvents="box-none"
      style={[styles.hero, on && styles.raised, on && pin]}>
      {on ? (
        // Covers what scrolls up beneath the pinned number; a hairline shows once it's fully collapsed.
        <Animated.View style={[styles.backdrop, { backgroundColor: c.background }, backdrop]}>
          <Animated.View style={[styles.edge, { backgroundColor: c.separator }, edge]} />
        </Animated.View>
      ) : null}
      {label ? (
        <Animated.View style={on ? labelStyle : null} onLayout={on ? (e) => labelH.set(e.nativeEvent.layout.height) : undefined}>
          <Text variant="subheadline" color="secondary" weight="500">
            {label}
          </Text>
        </Animated.View>
      ) : null}
      <Animated.View
        style={[styles.valueBox, on && valueStyle]}
        onLayout={on ? (e) => valueH.set(e.nativeEvent.layout.height) : undefined}>
        <Text variant="largeTitle" rounded tabular style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </Animated.View>
      <Animated.View style={[styles.caption, on && captionStyle]}>{caption}</Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: layout.margin,
    paddingTop: PAD_TOP,
    paddingBottom: PAD_BOTTOM,
  },
  raised: {
    zIndex: 10,
  },
  backdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  valueBox: {
    transformOrigin: 'left top',
  },
  value: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '700',
  },
  caption: {
    minHeight: 19,
  },
});
