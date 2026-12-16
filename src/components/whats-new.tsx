import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Switch, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMoney } from '@/hooks/use-money';
import { haptics } from '@/lib/haptics';
import { itemsFor, type WhatsNewItem, type WhatsNewPicture, type WhatsNewRelease } from '@/lib/whats-new';
import { openPaywall, usePro } from '@/store/pro';
import { closeWhatsNew, useWhatsNew } from '@/store/whats-new';
import { layout, useColors } from '@/theme';

import { Button } from './button';
import { Row, Section } from './list';
import { ProBadge } from './pro-badge';
import { WhereItWentCard } from './spending-cards';
import { BiggestMoversCard, DebtFreeCard, MilestonesCard, MonthlyChangeCard, type Lock } from './progress-cards';
import { SampleData } from './sample';
import { PagerColumn, usePagerWidth } from './pager-column';
import { Text } from './text';

/**
 * The What's New pages: one per change, each with the real thing pictured
 * (drawn from the sample, so it looks the way it will once in use), a NEW or
 * CHANGED tag with where to find it, and a line on what it does now. Swipe or
 * tap Next; the last page's button closes it.
 */
export function WhatsNewSheet({
  release,
  onDone,
  start = 0,
  free,
}: {
  release: WhatsNewRelease;
  onDone: () => void;
  start?: number;
  /** Screenshot builds: draw it as a free user sees it. */
  free?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pager = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(start);
  const width = usePagerWidth(pager, page);
  const [height, setHeight] = useState(0);
  const pro = usePro() && !free;
  const items = itemsFor(release, pro);
  const count = items.length;
  const last = page >= count - 1;

  const next = () => {
    haptics.selection();
    pager.current?.scrollTo({ x: (page + 1) * width, animated: true });
    setPage(page + 1);
  };

  return (
    <View style={[styles.sheet, { backgroundColor: c.background, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
      <PagerColumn width={width}>
      <View style={styles.top}>
        <Text variant="subheadline" color="secondary" weight="600">
          What’s New in {release.version}
        </Text>
        {last ? null : (
          <Pressable onPress={onDone} hitSlop={12} accessibilityRole="button" style={styles.skip}>
            <Text variant="body" color="tint">
              Skip
            </Text>
          </Pressable>
        )}
      </View>
      <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {height > 0 ? (
          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            contentOffset={{ x: start * width, y: 0 }}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
            {items.map((item) => (
              <ItemPage key={item.title} item={item} pro={pro} width={width} height={height} />
            ))}
          </ScrollView>
        ) : null}
      </View>
      {count > 1 ? (
        <View style={styles.dots}>
          {items.map((item, i) => (
            <View key={item.title} style={[styles.dot, { backgroundColor: i === page ? c.text : c.tertiary }]} />
          ))}
        </View>
      ) : null}
      <Button title={last ? 'Done' : 'Next'} onPress={last ? onDone : next} style={styles.button} />
      </PagerColumn>
    </View>
  );
}

function ItemPage({ item, pro, width, height }: { item: WhatsNewItem; pro: boolean; width: number; height: number }) {
  const c = useColors();
  const isNew = item.kind === 'new';
  // On a small iPhone a tall card would run over the words and the button:
  // it shrinks to the room there is instead.
  const [room, setRoom] = useState(0);
  const [tall, setTall] = useState(0);
  const scale = room > 0 && tall > room ? room / tall : 1;
  return (
    <View style={{ width, height }} accessible={false}>
      <View style={styles.words}>
        <View style={styles.tagRow}>
          <View style={[styles.tag, { backgroundColor: isNew ? c.up : c.tint }]}>
            <Text variant="caption" weight="700" color="#FFFFFF" style={styles.tagText}>
              {isNew ? 'NEW' : 'CHANGED'}
            </Text>
          </View>
          <Text variant="footnote" color="secondary">
            {item.where}
          </Text>
          {item.pro && !pro ? <ProBadge /> : null}
        </View>
        <Text variant="title1" style={{ marginTop: 10 }}>
          {item.title}
        </Text>
        <Text variant="body" color="secondary" style={{ marginTop: 6 }}>
          {item.text}
        </Text>
      </View>
      <View
        style={styles.pictureArea}
        pointerEvents="none"
        onLayout={(e) => setRoom(e.nativeEvent.layout.height - PICTURE_PAD * 2)}>
        <View style={{ transform: [{ scale }] }} onLayout={(e) => setTall(e.nativeEvent.layout.height)}>
          {/* Debt-Free reads the three-year sample: the ten-year one buys a house partway
              through, so its debts jump up before they head down. */}
          <SampleData recent={item.picture === 'debt-free'}>
            <Picture which={item.picture} />
          </SampleData>
          <Text variant="caption" color="tertiary" align="center" style={{ marginTop: 6 }}>
            Example numbers
          </Text>
        </View>
      </View>
      {item.pro && !pro ? (
        <Button title="See It in Pro" kind="tinted" onPress={() => openPaywall('insights')} style={styles.proButton} />
      ) : null}
    </View>
  );
}

/** The real card or setting, unlocked, reading the sample around it. */
function Picture({ which }: { which: WhatsNewPicture }) {
  const money = useMoney();
  const lock: Lock = { locked: false, money, card: {}, text: (answer) => answer };
  switch (which) {
    case 'monthly-change':
      return <MonthlyChangeCard lock={lock} />;
    case 'milestones':
      return <MilestonesCard lock={lock} />;
    case 'debt-free':
      return <DebtFreeCard lock={lock} />;
    case 'movers':
      return <BiggestMoversCard lock={lock} />;
    case 'where-it-went':
      return <WhereItWentCard lock={lock} />;
    case 'show-switches':
      return (
        <View>
          <Section header="Show" footer="Hidden tabs keep their data. Net Worth or Spending always stays on.">
            <Row title="Net Worth" accessory={<Switch value disabled />} />
            <Row title="Spending" accessory={<Switch value={false} />} />
            <Row title="Insights" accessory={<Switch value />} />
          </Section>
        </View>
      );
  }
}

/**
 * Over the whole app, once after an update with something new (see
 * store/whats-new). Slides up like a sheet and back down when closed. The
 * lock screen still covers it.
 */
export function WhatsNew() {
  const release = useWhatsNew((s) => s.release);
  const { height } = useWindowDimensions();
  const [slide] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!release) return;
    slide.setValue(1);
    Animated.spring(slide, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 14 }).start();
  }, [release, slide]);

  if (!release) return null;

  const done = () => {
    haptics.selection();
    Animated.timing(slide, { toValue: 1, duration: 300, useNativeDriver: true }).start(() => closeWhatsNew());
  };

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { zIndex: 998, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }] },
      ]}>
      <WhatsNewSheet release={release} onDone={done} />
    </Animated.View>
  );
}

const PICTURE_PAD = 12;

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  top: { height: 34, alignItems: 'center', justifyContent: 'center', paddingHorizontal: layout.margin },
  skip: { position: 'absolute', right: layout.margin },
  words: { paddingHorizontal: layout.margin + 8, paddingTop: 12 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { letterSpacing: 0.5 },
  pictureArea: { flex: 1, justifyContent: 'center', paddingVertical: PICTURE_PAD, overflow: 'hidden' },
  proButton: { height: 44, borderRadius: 22, marginHorizontal: layout.margin + 40, marginBottom: 4 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 12 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  button: { height: 52, borderRadius: 26, marginHorizontal: layout.margin },
});
