import { useState, type ReactNode } from 'react';
import { StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { layout, useColors } from '@/theme';

import { useCollapse } from './collapse';
import { Text } from './text';

/** How small the number gets once docked (34 pt becomes about 21). */
const SMALL = 0.62;
const PAD_TOP = 2;
const PAD_BOTTOM = 10;
/** Room under the small number when docked. */
const DOCK_BOTTOM = 6;
/** How far before docking the number starts to shrink. */
const EARLY = 60;
/** How far above the number its backdrop reaches, to cover what passes under the top bar. */
const BACKDROP_REACH = 160;

/**
 * The big number with a caption underneath. On a page that collapses it's
 * centered under the chart, and as the page scrolls it slides up over the
 * chart, docks at the top and shrinks into a slim bar (like the owner's reference
 * app); scrolling back down lets it go again.
 */
export function Hero({ label, value, caption }: { label?: string; value: string; caption?: ReactNode }) {
  const c = useColors();
  const collapse = useCollapse();
  const full = useSharedValue(0);
  const textH = useSharedValue(0);
  // The small label over the number fades as it docks, so the slim bar holds just the
  // number on every page (owner, Dec 14: Spending's bar showed "Spent in 2026", Net Worth's didn't).
  const labelH = useSharedValue(0);

  // The hero is a direct child of the page's content, so its layout y is its
  // place in the page (layout ignores the docking transform).
  const measure = (e: LayoutChangeEvent) => {
    full.set(e.nativeEvent.layout.height);
    collapse?.heroTop.set(e.nativeEvent.layout.y);
  };
  const setDock = () => collapse?.dock.set(PAD_TOP + (textH.get() - labelH.get()) * SMALL + DOCK_BOTTOM);
  const measureText = (e: LayoutChangeEvent) => {
    textH.set(e.nativeEvent.layout.height);
    setDock();
  };
  const measureLabel = (e: LayoutChangeEvent) => {
    labelH.set(e.nativeEvent.layout.height);
    setDock();
  };

  // docked: how far it has been held back to stay at the top. p: 0 = full size, 1 = slim bar.
  // It shrinks by exactly as much as the page scrolls, so what's under it stays touching its edge.
  const offset = collapse?.offset;
  const inset = collapse?.inset;
  const heroTop = collapse?.heroTop;
  const state = useDerivedValue(() => {
    const compact = PAD_TOP + (textH.value - labelH.value) * SMALL + DOCK_BOTTOM;
    if (!offset || !heroTop || heroTop.value < 0) return { docked: 0, p: 0, compact, full: full.value, on: false };
    const scrolled = offset.value + (inset?.value ?? 0) - heroTop.value;
    const room = Math.max(1, full.value - compact);
    return {
      docked: Math.max(0, scrolled),
      // Starts shrinking a little before it docks, like the reference app, so it arrives already slimming.
      p: interpolate(scrolled, [-EARLY, room], [0, 1], Extrapolation.CLAMP),
      compact,
      full: full.value,
      on: scrolled > 0,
    };
  });

  // Once docked, the faded caption mustn't catch taps meant for the sticky header under it.
  const [docked, setDocked] = useState(false);
  useAnimatedReaction(
    () => state.value.p > 0.3,
    (now, before) => {
      if (now !== before) scheduleOnRN(setDocked, now);
    },
  );

  const dockStyle = useAnimatedStyle(() => ({ transform: [{ translateY: state.value.docked }] }));
  // Behind the docked bar, reaching up under the top buttons, so rows scroll out of sight beneath it.
  const backdrop = useAnimatedStyle(() => {
    const { p, compact, full: h, on } = state.value;
    // Transform only (no height changes), so it never costs a layout pass while scrolling.
    return { opacity: on ? 1 : 0, transform: [{ translateY: -(h - compact) * p }] };
  });
  // A hairline across the page under the number, like the reference app. It rides the
  // backdrop's bottom edge, so once docked it becomes the slim bar's bottom edge.
  const rule = useAnimatedStyle(() => {
    const { p, compact, full: h } = state.value;
    return { transform: [{ translateY: -(h - compact) * p }] };
  });
  // Shrinks, and moves up by the fading label's height so the number ends at the top of the bar.
  const textStyle = useAnimatedStyle(() => {
    const p = state.value.p;
    return { transform: [{ translateY: -labelH.value * SMALL * p }, { scale: 1 - (1 - SMALL) * p }] };
  });
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(state.value.p, [0, 0.35], [1, 0], Extrapolation.CLAMP),
  }));
  const captionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(state.value.p, [0, 0.35], [1, 0], Extrapolation.CLAMP),
  }));

  if (!collapse) {
    return (
      <Animated.View style={styles.hero}>
        {label ? (
          <Text variant="subheadline" color="secondary" weight="500">
            {label}
          </Text>
        ) : null}
        <Text variant="largeTitle" rounded tabular style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <Animated.View style={styles.caption}>{caption}</Animated.View>
      </Animated.View>
    );
  }

  return (
    <Animated.View onLayout={measure} pointerEvents="box-none" style={[styles.hero, styles.docking, !caption && styles.noCaption, dockStyle]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.backdrop, { backgroundColor: c.background }, backdrop]}
      />
      <Animated.View pointerEvents="none" style={[styles.rule, { backgroundColor: c.separator }, rule]} />
      <Animated.View pointerEvents="none" style={[styles.text, textStyle]} onLayout={measureText}>
        {label ? (
          <Animated.View onLayout={measureLabel} style={labelStyle}>
            <Text variant="subheadline" color="secondary" weight="500" align="center" numberOfLines={1}>
              {label}
            </Text>
          </Animated.View>
        ) : null}
        <Text variant="largeTitle" rounded tabular align="center" style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </Animated.View>
      {/* No empty caption row: with nothing under the number (Net Worth), the line comes right after it. */}
      {caption ? (
        <Animated.View pointerEvents={docked ? 'none' : 'box-none'} style={[styles.caption, styles.centered, captionStyle]}>
          {caption}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: layout.margin,
    paddingTop: PAD_TOP,
    paddingBottom: PAD_BOTTOM,
  },
  noCaption: {
    paddingBottom: 12,
  },
  rule: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  docking: {
    zIndex: 10,
    alignItems: 'center',
  },
  // Tall enough to reach up under the top bar; it slides up as the bar slims.
  backdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: -BACKDROP_REACH,
  },
  text: {
    alignSelf: 'stretch',
    alignItems: 'center',
    transformOrigin: 'center top',
  },
  value: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '700',
  },
  caption: {
    minHeight: 19,
  },
  centered: {
    alignItems: 'center',
  },
});
