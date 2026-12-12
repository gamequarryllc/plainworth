import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/theme';

import { usePageScroll } from './collapse';

/** The bar's height once a large title has collapsed into it. */
const BAR = 44;

/**
 * Something near the top of a page that stays in reach as the page scrolls,
 * like the App Store's Today / Games switch: once it reaches the bar it sticks
 * just under it, on the page's background, with the rest sliding up beneath.
 * When `resetKey` changes while it's stuck (the switch flipped), the page goes
 * back to just under it, so the other side starts from its top.
 * It must be a direct child of the page's content.
 */
export function Pinned({ children, resetKey }: { children: ReactNode; resetKey?: string }) {
  const c = useColors();
  const page = usePageScroll();
  const insets = useSafeAreaInsets();
  // On iOS the page runs under the translucent bar, so the switch stops below it.
  const barBottom = Platform.OS === 'ios' ? insets.top + BAR : 0;
  const top = useSharedValue(-1);
  const offset = page?.offset;

  const measure = (e: LayoutChangeEvent) => top.set(e.nativeEvent.layout.y);
  const pin = useAnimatedStyle(() => {
    if (!offset || top.value < 0) return { transform: [{ translateY: 0 }] };
    return { transform: [{ translateY: Math.max(0, offset.value + barBottom - top.value) }] };
  });
  const edge = useAnimatedStyle(() => ({
    opacity: offset && top.value >= 0 && offset.value + barBottom - top.value > 0 ? 1 : 0,
  }));

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!page || !offset || top.get() < 0) return;
    const stuckAt = top.get() - barBottom;
    if (offset.get() > stuckAt) page.scrollRef.current?.scrollTo({ y: stuckAt, animated: false });
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Animated.View onLayout={measure} style={[styles.pinned, { backgroundColor: c.background }, pin]}>
      {children}
      <Animated.View style={[styles.edge, { backgroundColor: c.separator }, edge]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pinned: {
    zIndex: 10,
  },
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
});
