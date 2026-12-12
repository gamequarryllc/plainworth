import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { haptics } from '@/lib/haptics';
import { layout, useColors } from '@/theme';

import { Text } from './text';

const InPager = createContext(false);

/** True inside a YearPager: a sideways swipe there turns the page, so bar charts leave it alone (hold, then drag, to look). */
export function useInYearPager() {
  return useContext(InPager);
}

/**
 * A card's content one year at a time, swiped sideways like Distribution Over
 * Time: older years sit to the left, so a swipe right goes back. It opens on
 * `value` and calls `onChange` as each year slides in, so the card's sentence
 * follows the finger. While sliding, the year floats over the middle; at rest,
 * a row of dots under it says there are more years and which one this is.
 * With one year, or locked, it's just that year's content.
 */
export function YearPager({
  years,
  value,
  onChange,
  render,
  locked,
  bleed = layout.margin,
  dots = 'bottom',
  style,
}: {
  /** Newest first, as the year lists in insights.ts come. */
  years: number[];
  value: number;
  onChange: (year: number) => void;
  render: (year: number) => ReactNode;
  locked?: boolean;
  /** How far the pages run past the content on each side: to the card's edges by default. */
  bleed?: number;
  /** Where the dots go: under a card's content, or over a long page's. */
  dots?: 'top' | 'bottom';
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const shown = useRef(value);
  const dragging = useRef(false);
  const [fade] = useState(() => new Animated.Value(0));
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [sliding, setSliding] = useState<number | null>(null);

  // Oldest on the left, so the newest is where it opens and history is a swipe right.
  const pages = [...years].reverse();
  const page = width + bleed * 2;
  const index = Math.max(0, pages.indexOf(value));

  // Back on the right page when the years change under it (a new year of data) or it's laid out again.
  useEffect(() => {
    if (!page || dragging.current) return;
    shown.current = value;
    scroller.current?.scrollTo({ x: index * page, animated: false });
  }, [index, page, pages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      if (hide.current) clearTimeout(hide.current);
    },
    [],
  );

  if (years.length < 2 || locked) return <View style={style}>{render(value)}</View>;

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const show = (on: boolean) => {
    if (hide.current) clearTimeout(hide.current);
    hide.current = null;
    if (on) {
      Animated.timing(fade, { toValue: 1, duration: 120, useNativeDriver: true }).start();
    } else {
      hide.current = setTimeout(() => {
        Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setSliding(null));
      }, 450);
    }
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!page) return;
    const at = Math.min(pages.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / page)));
    const year = pages[at];
    if (year === shown.current) return;
    shown.current = year;
    if (dragging.current) {
      haptics.selection();
      setSliding(year);
    }
    onChange(year);
  };
  const settle = () => {
    dragging.current = false;
    show(false);
  };

  const row = (
    <View style={[styles.dots, dots === 'top' ? styles.dotsTop : styles.dotsBottom]} pointerEvents="none">
      {pages.map((y) => (
        <View
          key={y}
          style={[styles.dot, { backgroundColor: y === value ? c.text : c.fillStrong }]}
        />
      ))}
    </View>
  );

  return (
    <View style={style} onLayout={onLayout}>
      {dots === 'top' ? (
        <>
          <Text variant="headline" weight="700" align="center" tabular style={styles.title}>
            {String(value)}
          </Text>
          {row}
        </>
      ) : null}
      {width === 0 ? (
        render(value)
      ) : (
        <View>
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -bleed }}
            contentOffset={{ x: index * page, y: 0 }}
            scrollEventThrottle={16}
            onScroll={onScroll}
            onScrollBeginDrag={() => {
              dragging.current = true;
              setSliding(shown.current);
              show(true);
            }}
            onScrollEndDrag={() => {
              // A flick goes on to settle; a slow drag that stops on a page is done here.
              hide.current = setTimeout(settle, 400);
            }}
            onMomentumScrollBegin={() => {
              if (hide.current) clearTimeout(hide.current);
              hide.current = null;
            }}
            onMomentumScrollEnd={settle}
            accessibilityLabel={`${value}. Swipe for other years.`}>
            {pages.map((y) => (
              <View key={y} style={{ width: page, paddingHorizontal: bleed }} accessibilityElementsHidden={y !== value}>
                <InPager.Provider value>{render(y)}</InPager.Provider>
              </View>
            ))}
          </ScrollView>
          {sliding != null ? (
            <Animated.View style={[styles.badgeWrap, { opacity: fade }]} pointerEvents="none">
              <View style={[styles.badge, { backgroundColor: c.fillStrong }]}>
                <Text variant="title3" weight="700" rounded tabular>
                  {String(sliding)}
                </Text>
              </View>
            </Animated.View>
          ) : null}
        </View>
      )}
      {dots === 'bottom' ? row : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  dotsBottom: {
    marginTop: 10,
  },
  dotsTop: {
    marginBottom: 10,
  },
  title: {
    marginBottom: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
  },
});
