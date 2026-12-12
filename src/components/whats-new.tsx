import { useEffect, useMemo, useState } from 'react';
import { Animated, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MONTHS_SHORT, todayKey } from '@/lib/dates';
import { haptics } from '@/lib/haptics';
import { netWorthHistory } from '@/lib/trends';
import type { WhatsNewRelease } from '@/lib/whats-new';
import { usePro } from '@/store/pro';
import { sampleData } from '@/store/sample';
import { closeWhatsNew, useWhatsNew } from '@/store/whats-new';
import { layout, useColors } from '@/theme';

import { Button } from './button';
import { ChangeBars } from './change-bars';
import { Icon } from './icon';
import { ProBadge } from './pro-badge';
import { Text } from './text';

/**
 * The What's New page itself: a picture of the headline feature, then each new
 * thing as an icon, a name and one line, then Continue. PRO capsules show only
 * to people without Pro.
 */
export function WhatsNewSheet({ release, onDone }: { release: WhatsNewRelease; onDone: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pro = usePro();
  const bars = useExampleBars();

  return (
    <View style={[styles.sheet, { backgroundColor: c.background, paddingBottom: insets.bottom + 8 }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 28 }]} showsVerticalScrollIndicator={false}>
        <Text variant="largeTitle" align="center">
          What’s New
        </Text>
        <Text variant="subheadline" color="secondary" align="center" style={{ marginTop: 4 }}>
          Plainworth {release.version}
        </Text>

        <View style={[styles.hero, { backgroundColor: c.card }]} pointerEvents="none">
          <View style={styles.heroTop}>
            <Text variant="footnote" color="secondary" weight="600">
              Monthly Change
            </Text>
            <Text variant="caption" color="tertiary">
              Example
            </Text>
          </View>
          <ChangeBars bars={bars} height={96} />
        </View>

        {release.items.map((item) => (
          <View key={item.title} style={styles.item} accessible accessibilityLabel={`${item.title}${item.pro && !pro ? ', Pro' : ''}. ${item.text}`}>
            <View style={styles.iconBox}>
              <Icon name={item.icon} size={26} color={c.tint} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text variant="headline" style={{ flexShrink: 1 }}>
                  {item.title}
                </Text>
                {item.pro && !pro ? <ProBadge /> : null}
              </View>
              <Text variant="subheadline" color="secondary" style={{ marginTop: 2 }}>
                {item.text}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <Button title="Continue" onPress={onDone} style={styles.button} />
    </View>
  );
}

/**
 * Over the whole app, once after an update with something new (see
 * store/whats-new). Slides up like a sheet and fades away on Continue. The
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

/** The sample's last twelve months of net worth change, for the picture at the top. */
function useExampleBars() {
  return useMemo(() => {
    const data = sampleData();
    const history = netWorthHistory(data, todayKey()).slice(-12);
    return history.map((m) => ({
      value: m.change,
      label: MONTHS_SHORT[m.month - 1][0],
      faded: !m.finished,
    }));
  }, []);
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  content: { paddingHorizontal: layout.margin + 8, paddingBottom: 16 },
  hero: { borderRadius: 20, padding: 14, paddingBottom: 6, marginTop: 24, marginBottom: 26 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 },
  item: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', marginBottom: 22 },
  iconBox: { width: 36, alignItems: 'center', paddingTop: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { height: 52, borderRadius: 26, marginHorizontal: layout.margin },
});
