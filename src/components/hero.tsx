import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import Animated from 'react-native-reanimated';

import { layout } from '@/theme';

import { useCollapse, useHeroFade } from './collapse';
import { Text } from './text';

/**
 * The big number at the top of a screen with a caption underneath. On a
 * screen that collapses, it fades as it scrolls under the navigation bar and
 * a small copy takes its place there.
 */
export function Hero({ label, value, caption }: { label?: string; value: string; caption?: ReactNode }) {
  const collapse = useCollapse();
  const fade = useHeroFade(collapse);
  const valueRef = useRef<HostInstance>(null);

  useEffect(() => {
    collapse?.store.set({ label, value });
  }, [collapse, label, value]);
  useEffect(() => () => collapse?.store.set(null), [collapse]);

  // Where the number sits in the page, so the hand-off starts as it reaches the bar.
  const measure = () => {
    const content = collapse?.contentRef.current;
    const node = valueRef.current;
    if (!collapse || !content || !node) return;
    node.measureLayout(content, (_x, y, _w, h) => {
      collapse.heroTop.value = y;
      collapse.heroBottom.value = y + h;
    });
  };

  return (
    <Animated.View style={[styles.hero, fade]} onLayout={collapse ? measure : undefined}>
      {label ? (
        <Text variant="subheadline" color="secondary" weight="500">
          {label}
        </Text>
      ) : null}
      <View ref={valueRef} collapsable={false} onLayout={collapse ? measure : undefined}>
        <Text variant="largeTitle" rounded tabular style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
      <View style={styles.caption}>{caption}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: layout.margin,
    paddingTop: 2,
    paddingBottom: 10,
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
