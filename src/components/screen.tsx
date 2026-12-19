import { Stack, useGlobalSearchParams, useNavigation, useRoute } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
  type HostInstance,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedRef, useAnimatedStyle, useAnimatedScrollHandler, useSharedValue, type AnimatedRef, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderHeightContext } from 'expo-router/react-navigation';

import { STORE_SHOTS } from '@/lib/store-shots';
import { layout, useColors, useZoom } from '@/theme';

import { CollapseContext, PageScrollContext, type Collapse, type PageScroll } from './collapse';
import { HeaderActions, InlineHeaderButtons, type HeaderItem } from './header-actions';
import { isGroup, type MenuItem } from './header-actions.types';
import { SampleStrip, useSampleGuard, useSamplePage } from './sample';
import { Text } from './text';
import { WideContext } from './wide';

interface ScreenProps {
  title?: string;
  /** Tab root screens use the large collapsing title. */
  large?: boolean;
  left?: HeaderItem[];
  right?: HeaderItem[];
  children?: ReactNode;
  scroll?: boolean;
  /** Pull down to refresh. */
  onRefresh?: () => Promise<void>;
  /** The screen has text fields: make room for the keyboard and keep the field being typed in above it. */
  form?: boolean;
  /** Open scrolled to the bottom (App Store screenshot builds). */
  atEnd?: boolean;
  /**
   * The page's header collapses as it scrolls: the chart drifts away, the big
   * number docks at the top and shrinks, and sticky section headers pin under it. Not for pages with a native large
   * title, which collapses by itself.
   */
  collapse?: boolean;
  /** Cards may sit two across on a wide screen (wrap them in CardGrid). */
  columns?: boolean;
}

const isWeb = Platform.OS === 'web';

const ScrollLock = createContext<(locked: boolean) => void>(() => {});

/**
 * Lets something inside a screen, like a chart being dragged, stop the page
 * from scrolling until the finger lifts.
 */
export function useScrollLock() {
  return useContext(ScrollLock);
}

export function Screen({ title, large, left, right: rightItems, children, scroll = true, onRefresh, form, atEnd, collapse, columns }: ScreenProps) {
  const c = useColors();
  // A page opened from a sample page says so at the top, and its menus
  // (Edit, Add and the like) ask to start with real numbers instead.
  // Plain buttons, like a month's up and down arrows, still work.
  const sample = useSamplePage() && !large;
  const guard = useSampleGuard();
  const guardMenu = (items: MenuItem[]): MenuItem[] =>
    items.map((m) => (isGroup(m) ? { ...m, items: guardMenu(m.items) } : { ...m, onPress: guard(m.onPress) }));
  const right = sample
    ? rightItems?.map((item) => (item.menu ? { ...item, menu: guardMenu(item.menu) } : item))
    : rightItems;
  const [refreshing, setRefreshing] = useState(false);
  // Room for anything the system puts along a side edge, like the folded
  // iPhone Duo's bar of status and buttons on the right. Zero on other phones and iPads.
  const { left: safeLeft, right: safeRight } = useSafeAreaInsets();
  const sides = { paddingLeft: safeLeft, paddingRight: safeRight };
  // The page's own width (a sheet on an iPad is narrower than the window).
  const [pageWidth, setPageWidth] = useState(0);
  const twoAcross = !!columns && pageWidth >= layout.twoColumns;
  const zoom = useZoom();
  const wide = useMemo(
    () => ({ wide: pageWidth > layout.readable * zoom, columns: twoAcross }),
    [pageWidth, twoAcross, zoom],
  );
  // The column grows with the text on a big screen, so lines keep the same length.
  const column = [twoAcross ? styles.readableWide : styles.readable, { maxWidth: (twoAcross ? layout.readableWide : layout.readable) * zoom }];
  const onPageLayout = (e: LayoutChangeEvent) => setPageWidth(Math.round(e.nativeEvent.layout.width));
  const [locked, setLocked] = useState(false);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  // Where the page rests: iOS can start content under the bar (resting scrolled
  // to minus the bar's height) or below it (resting at 0). Measured rather than
  // assumed: until the first scroll, the gap between the scroll view's top and
  // the content's top is that resting inset.
  // Until measured, the header's height is the best guess (iOS lays the page under the bar).
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const inset = useSharedValue(Platform.OS === 'ios' ? headerHeight : 0);
  const scrollY = useSharedValue(Platform.OS === 'ios' ? -headerHeight : 0);
  const scrolledOnce = useSharedValue(false);
  const moved = useSharedValue(false);
  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: () => {
      moved.value = true;
    },
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
      scrolledOnce.value = true;
    },
  });
  const roomRef = useRef<HostInstance>(null);
  const keyboardRoom = useKeyboardRoom(!!form && scroll, scrollRef, scrollY, roomRef);
  const collapsing = !!collapse && scroll;
  const contentRef = useRef<HostInstance>(null);
  const heroTop = useSharedValue(-1);
  const dock = useSharedValue(0);
  const collapseValue = useMemo<Collapse | null>(
    () => (collapsing ? { offset: scrollY, inset, contentRef, heroTop, dock } : null),
    [collapsing, scrollY, inset, heroTop, dock],
  );
  // Measured a few times after the first layout, since iOS applies the bar's
  // inset a moment later (measuring too early read 0 and docked under the bar).
  const measureRest = () => {
    if (Platform.OS !== 'ios') return;
    const once = () => {
      const view = scrollRef.current;
      const content = contentRef.current;
      if (!view || !content || moved.get()) return;
      view.measureInWindow((_x, viewY) => {
        content.measureInWindow((_cx, contentY) => {
          if (moved.get()) return;
          const rest = Math.round(contentY - viewY);
          if (rest <= 0) return;
          inset.set(rest);
          if (!scrolledOnce.get()) scrollY.set(-rest);
        });
      });
    };
    [0, 120, 400, 1000].forEach((ms) => setTimeout(once, ms));
  };

  useTapToTop(scroll, scrollRef, inset);
  const pageScroll = useMemo<PageScroll>(
    () => ({ offset: scrollY, scrollRef: scrollRef as unknown as RefObject<ScrollViewInstance | null> }),
    [scrollY, scrollRef],
  );
  const refresh = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };
  // A screen already open when asked to show its end (a second link to it) gets no new content size.
  useEffect(() => {
    if (!atEnd) return;
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 400);
    return () => clearTimeout(t);
  }, [atEnd, scrollRef]);
  // Screenshot builds only (tools/ui_review.sh): a `y` link parameter scrolls
  // the screen down that far, so a script can photograph every part of it.
  const shotY = useGlobalSearchParams<{ y?: string }>().y;
  useEffect(() => {
    // y=0 leaves a freshly opened screen at rest: scrolling to 0 would put the
    // top of the page under the bar, since iOS rests it below the bar.
    if (!STORE_SHOTS || shotY == null || !Number(shotY)) return;
    const t = setTimeout(() => scrollRef.current?.scrollTo({ y: Number(shotY) || 0, animated: false }), 600);
    return () => clearTimeout(t);
  }, [shotY, scrollRef]);
  // The browser preview has no native large titles, so draw one in the content.
  const inlineTitle = isWeb && large;
  return (
    <WideContext.Provider value={wide}>
      <Stack.Screen
        options={{
          ...(title != null ? { title } : null),
          ...(inlineTitle ? { headerShown: false } : null),
        }}
      />
      {!inlineTitle ? <HeaderActions left={left} right={right} /> : null}
      {scroll ? (
        <ScrollLock.Provider value={setLocked}>
          <CollapseContext.Provider value={collapseValue}>
          <PageScrollContext.Provider value={pageScroll}>
          <Animated.ScrollView
            ref={scrollRef}
            onLayout={onPageLayout}
            scrollEnabled={!locked}
            style={{ flex: 1, backgroundColor: c.background }}
            contentContainerStyle={[styles.content, sides]}
            contentInsetAdjustmentBehavior="automatic"
            // React Native's own keyboard handling scrolls the page up under the
            // title bar when the keyboard opens, so forms make room themselves.
            automaticallyAdjustKeyboardInsets={false}
            scrollToOverflowEnabled={form}
            onContentSizeChange={atEnd ? () => scrollRef.current?.scrollToEnd({ animated: false }) : undefined}
            onScroll={onScroll}
            scrollEventThrottle={16}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} /> : undefined}>
            <View ref={contentRef} collapsable={false} onLayout={measureRest} style={column}>
              {/* Rows added or removed later slide and fade in place; the first draw just appears. */}
              <LayoutAnimationConfig skipEntering>
                {inlineTitle ? <LargeTitle title={title ?? ''} left={left} right={right} /> : null}
                {sample ? <SampleStrip /> : null}
                {children}
              </LayoutAnimationConfig>
            </View>
            {keyboardRoom > 0 ? <View ref={roomRef} collapsable={false} style={{ height: keyboardRoom }} /> : null}
          </Animated.ScrollView>
          <TopCover inset={inset} collapsedLarge={!!large && !!title} />
          </PageScrollContext.Provider>
          </CollapseContext.Provider>
        </ScrollLock.Provider>
      ) : (
        <View style={[{ flex: 1, backgroundColor: c.background }, sides]} onLayout={onPageLayout}>
          <View style={[column, { flex: 1 }]}>
            {sample ? <SampleStrip /> : null}
            {children}
          </View>
        </View>
      )}
    </WideContext.Provider>
  );
}

/**
 * Tapping the open tab's button again scrolls its first page back to the top,
 * as the system tab bar did. (A pushed page goes back to the first page first;
 * the stack does that itself.) The top is where the page rests, under the bar,
 * not y=0.
 */
function useTapToTop(enabled: boolean, scrollRef: AnimatedRef<Animated.ScrollView>, inset: SharedValue<number>) {
  const navigation = useNavigation();
  const route = useRoute();
  useEffect(() => {
    if (!enabled) return;
    const unsubscribes: (() => void)[] = [];
    // The tab navigator is a parent of this page's stack; a sheet has none.
    let nav: typeof navigation | undefined = navigation;
    while (nav) {
      if (nav.getState()?.type === 'tab') {
        unsubscribes.push(
          nav.addListener('tabPress' as never, (e: { defaultPrevented?: boolean }) => {
            const focused = navigation.isFocused();
            const first = nav === navigation || navigation.getState()?.routes[0]?.key === route.key;
            requestAnimationFrame(() => {
              if (focused && first && !e.defaultPrevented) {
                scrollRef.current?.scrollTo({ y: -inset.get(), animated: true });
              }
            });
          }),
        );
      }
      nav = nav.getParent();
    }
    return () => unsubscribes.forEach((u) => u());
  }, [enabled, navigation, route.key, scrollRef, inset]);
}

/**
 * Space under a form for the keyboard, so every field can be scrolled above
 * it, and a scroll that brings the field being typed in into view when the
 * keyboard would cover it. iOS only: Android resizes the window instead.
 *
 * When the keyboard goes away the page first scrolls itself back within its
 * real end, along with the keyboard, and only then drops the space. Dropping
 * the space while scrolled into it made iOS snap the page back without telling
 * the docked number, which hung halfway down the page for a moment (Dec 19).
 */
function useKeyboardRoom(
  enabled: boolean,
  scrollRef: RefObject<ScrollViewInstance | null>,
  scrollY: SharedValue<number>,
  roomRef: RefObject<HostInstance | null>,
): number {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [room, setRoom] = useState(0);
  const bottomInset = insets.bottom;
  const open = useRef(false);

  useEffect(() => {
    if (!enabled || Platform.OS !== 'ios') return;
    // Only the screen in front reacts, not one waiting under a sheet.
    const subs = [
      Keyboard.addListener('keyboardWillShow', (e) => {
        open.current = true;
        if (navigation.isFocused()) setRoom(Math.max(0, e.endCoordinates.height - bottomInset));
      }),
      Keyboard.addListener('keyboardDidShow', (e) => {
        if (!navigation.isFocused()) return;
        const input = TextInput.State.currentlyFocusedInput();
        input?.measureInWindow((_x, y, _width, height) => {
          const covered = y + height + 16 - e.endCoordinates.screenY;
          if (covered > 0) scrollRef.current?.scrollTo({ y: scrollY.get() + covered, animated: true });
        });
      }),
      Keyboard.addListener('keyboardWillHide', () => {
        open.current = false;
        const view = scrollRef.current;
        const spacer = roomRef.current;
        if (!view || !spacer || !navigation.isFocused()) return;
        // How far the page is scrolled past where it will end once the space is gone.
        view.measureInWindow((_x, viewY, _w, viewH) => {
          spacer.measureInWindow((_sx, spacerY) => {
            const viewBottom = viewY + viewH;
            // iOS keeps the page's end clear of the home indicator when the page reaches it.
            const clear = Math.max(0, viewBottom - (Dimensions.get('window').height - bottomInset));
            const end = spacerY + styles.content.paddingBottom;
            const over = viewBottom - clear - end;
            if (over > 0) scrollRef.current?.scrollTo({ y: scrollY.get() - over, animated: true });
          });
        });
      }),
      Keyboard.addListener('keyboardDidHide', () => {
        // The page is back within its end by now, so the space goes without moving anything.
        // (Not if the keyboard already came back for another field.)
        if (!open.current) setRoom(0);
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [enabled, navigation, bottomInset, scrollRef, scrollY, roomRef]);

  return room;
}

/** The buttons in a row along the top, as in the iOS navigation bar, with the title below. */
function LargeTitle({ title, left, right }: { title: string; left?: HeaderItem[]; right?: HeaderItem[] }) {
  return (
    <View style={styles.largeTitle}>
      <View style={styles.titleBar}>
        {left?.length ? <InlineHeaderButtons items={left} /> : <View />}
        {right?.length ? <InlineHeaderButtons items={right} /> : null}
      </View>
      {title ? (
        <Text variant="largeTitle" numberOfLines={1}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  content: {
    paddingBottom: isWeb ? 110 : 40,
  },
  // Full width on a phone; a centered column on a wide screen (iPad, unfolded phone).
  readable: {
    width: '100%',
    maxWidth: layout.readable,
    alignSelf: 'center',
  },
  readableWide: {
    width: '100%',
    maxWidth: layout.readableWide,
    alignSelf: 'center',
  },
  largeTitle: {
    paddingHorizontal: layout.margin,
    paddingTop: 8,
    paddingBottom: 4,
  },
  titleBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 40,
    marginHorizontal: -8,
    marginBottom: 6,
  },
});

/**
 * The strip under the top bar, in the page's color, so the bar looks solid and
 * nothing scrolling beneath it shows through (iOS lays the page under the bar).
 * On a tab with a large title it's the bar's height once the title has
 * collapsed into it; elsewhere it's the measured resting inset.
 */
function TopCover({ inset, collapsedLarge }: { inset: SharedValue<number>; collapsedLarge: boolean }) {
  const c = useColors();
  const safeTop = useSafeAreaInsets().top;
  const style = useAnimatedStyle(() => ({
    height: collapsedLarge ? safeTop + layout.navBar : inset.value,
  }));
  if (Platform.OS !== 'ios') return null;
  return <Animated.View pointerEvents="none" style={[styles.topCover, { backgroundColor: c.background }, style]} />;
}
