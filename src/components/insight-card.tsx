import { BlurView } from 'expo-blur';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';

import { layout, useColors } from '@/theme';

import { Icon } from './icon';
import { ProBadge } from './pro-badge';
import { Text } from './text';
import { useCardShape } from './wide';

/** Insights cards: inset and rounded like the account rows, a little apart. */
export const CARD_INSET = 10;
export const CARD_GAP = 10;
export const CARD_RADIUS = 16;

/**
 * One finding, in a rounded box like the account rows: a title, the one number
 * that answers it (or a short sentence), and a chart that shows it. Small print
 * waits behind an (i) by the title. With `onPress`, a chevron by the title
 * says there's more to see.
 */
export function InsightCard({
  label,
  sentence,
  note,
  children,
  onPress,
  locked,
  waiting,
  stat,
  accessory,
}: {
  label: string;
  sentence: string;
  /**
   * The card's answer as one big number with a short line beside it, in place
   * of the sentence. The sentence still shows while it's locked or waiting.
   */
  stat?: { value: string; color?: 'up' | 'down' | 'text'; line?: ReactNode; detail?: string | null };
  /** Small print on how it's figured, shown when the (i) is tapped. */
  note?: string | null;
  children?: ReactNode;
  onPress?: () => void;
  /** Part of Pro: a PRO badge by the label, and the chart is blurred behind an Unlock with Pro tag. */
  locked?: boolean;
  /** A small control by the label (a view menu). Hidden while locked or waiting. */
  accessory?: ReactNode;
  /** Not enough history yet: the chart is an example, blurred behind a tag with these words ("Needs 2 months of balances"). */
  waiting?: string;
}) {
  const c = useColors();
  const shape = useCardShape();
  const dark = useColorScheme() === 'dark';
  const [open, setOpen] = useState(false);
  const covered = locked || waiting != null;
  const hero = stat && !covered ? stat : null;
  const frame = [styles.card, { backgroundColor: c.card }, shape && styles.wide];
  const content = (
    <>
      <View style={styles.labelRow}>
        <Text variant="callout" weight="600" style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        {locked ? <ProBadge /> : null}
        {accessory && !covered ? accessory : null}
        {note ? (
          <Pressable
            onPress={() => setOpen((o) => !o)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="How it’s figured"
            accessibilityState={{ expanded: open }}>
            <Icon name="info.circle" size={15} color={open ? c.tint : c.tertiary} />
          </Pressable>
        ) : null}
        {onPress ? <Icon name="chevron.right" size={12} weight="semibold" color={c.tertiary} /> : null}
      </View>
      {hero ? (
        <View style={styles.stat}>
          <Text
            rounded
            tabular
            color={hero.color ?? 'text'}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            style={styles.statValue}>
            {hero.value}
          </Text>
          {hero.line ? (
            <Text variant="subheadline" color="secondary" numberOfLines={2} style={styles.statLine}>
              {hero.line}
            </Text>
          ) : null}
          {hero.detail ? (
            <Text variant="subheadline" color="secondary" style={styles.detail}>
              {hero.detail}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text variant="subheadline" color="secondary" style={styles.sentence}>
          {sentence}
        </Text>
      )}
      {children ? (
        <View style={styles.body} pointerEvents={covered ? 'none' : 'auto'}>
          {children}
          {covered ? (
            <>
              <BlurView intensity={28} tint={dark ? 'dark' : 'light'} style={styles.blur} />
              <View style={styles.unlock}>
                <View style={[styles.unlockTag, { backgroundColor: c.fillStrong }]}>
                  <Icon name={locked ? 'lock.fill' : 'hourglass'} size={12} weight="semibold" color={c.text} />
                  <Text variant="subheadline" weight="600">
                    {locked ? 'Unlock with Pro' : waiting}
                  </Text>
                </View>
              </View>
            </>
          ) : null}
        </View>
      ) : null}
      {note && open ? (
        <Text variant="footnote" color="secondary" style={styles.note}>
          {note}
        </Text>
      ) : null}
    </>
  );
  if (!onPress) return <View style={frame}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [frame, pressed && { backgroundColor: c.cardPressed }]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // A rounded box inset from the screen's edges, like the account rows.
  card: {
    marginTop: CARD_GAP,
    marginHorizontal: CARD_INSET,
    paddingHorizontal: layout.margin,
    paddingVertical: 14,
    borderRadius: CARD_RADIUS,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // On a wide page the column already insets it.
  wide: {
    borderWidth: 0,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    flex: 1,
  },
  sentence: {
    marginTop: 2,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 8,
    marginTop: 2,
  },
  statValue: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
  },
  statLine: {
    flexShrink: 1,
  },
  detail: {
    width: '100%',
    marginTop: 2,
  },
  body: {
    marginTop: 14,
  },
  // Out to the card's edges, so the blur has no visible border.
  blur: {
    position: 'absolute',
    top: -14,
    bottom: -14,
    left: -layout.margin,
    right: -layout.margin,
  },
  unlock: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  note: {
    marginTop: 12,
  },
});
