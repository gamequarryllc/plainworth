import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useColors } from '@/theme';

import { useCategoryColors } from './stacked-bars';
import { Text } from './text';

export interface RingSlice {
  id: string;
  name: string;
  /** Sizes the slice; any unit, as long as all slices share it. */
  amount: number;
  /** Shown on the right ("$1,250"). */
  value: string;
  /** Shown before the value ("49%"). */
  share: string;
}

/** Slices that get a color of their own; the rest share gray, like Storage's "Other". */
const COLORED = 7;
const SIZE = 190;
const STROKE = 22;
/** The gap between slices, as a share of the circle. */
const GAP = 0.012;

/**
 * Where a year's money went (or came from), like the Apple Card spending ring
 * in Wallet: one color per category around the total, then every category
 * listed under it with its color, share and amount. Rows open the category's
 * month-by-month chart when `onPress` is given.
 */
export function CategoryRing({
  slices,
  total,
  totalLabel,
  onPress,
}: {
  /** Biggest first. */
  slices: RingSlice[];
  total: string;
  /** Under the total ("a month"). */
  totalLabel: string;
  onPress?: (id: string) => void;
}) {
  const c = useColors();
  const palette = useCategoryColors();
  const color = (i: number) => (i < COLORED ? palette[i] : c.tertiary);
  const sum = slices.reduce((s, x) => s + Math.max(x.amount, 0), 0);

  const r = (SIZE - STROKE) / 2;
  const mid = SIZE / 2;
  const point = (t: number) => {
    const a = 2 * Math.PI * t;
    return `${(mid + r * Math.cos(a)).toFixed(2)},${(mid + r * Math.sin(a)).toFixed(2)}`;
  };
  // Starts at 12 o'clock and goes clockwise, biggest first.
  let at = -0.25;
  const arcs = sum
    ? slices.map((x, i) => {
        const f = Math.max(x.amount, 0) / sum;
        const from = at;
        at += f;
        // One slice is the whole ring: two half arcs, since one arc can't close a circle.
        if (f > 0.999) {
          return (
            <Path
              key={x.id}
              d={`M${point(0)} A${r},${r} 0 1 1 ${point(0.5)} A${r},${r} 0 1 1 ${point(1)}`}
              stroke={color(i)}
              strokeWidth={STROKE}
              fill="none"
            />
          );
        }
        // Too thin to show with a gap on each side.
        if (f <= GAP) return null;
        const start = from + GAP / 2;
        const end = from + f - GAP / 2;
        return (
          <Path
            key={x.id}
            d={`M${point(start)} A${r},${r} 0 ${end - start > 0.5 ? 1 : 0} 1 ${point(end)}`}
            stroke={color(i)}
            strokeWidth={STROKE}
            fill="none"
          />
        );
      })
    : null;

  return (
    <View>
      <View style={styles.ring} accessible accessibilityLabel={`${total} ${totalLabel}`}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={mid} cy={mid} r={r} stroke={c.fill} strokeWidth={STROKE} fill="none" />
          {arcs}
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <Text variant="title2" weight="700" tabular numberOfLines={1} adjustsFontSizeToFit style={styles.total}>
            {total}
          </Text>
          <Text variant="footnote" color="secondary">
            {totalLabel}
          </Text>
        </View>
      </View>
      <View style={styles.list}>
        {slices.map((x, i) => {
          const body = (
            <>
              <View style={[styles.dot, { backgroundColor: color(i) }]} />
              <Text numberOfLines={1} style={styles.name}>
                {x.name}
              </Text>
              <Text variant="footnote" color="secondary" tabular style={styles.share}>
                {x.share}
              </Text>
              <Text tabular style={styles.value}>
                {x.value}
              </Text>
            </>
          );
          const line = i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separator } : null;
          if (!onPress) {
            return (
              <View key={x.id} style={[styles.row, line]}>
                {body}
              </View>
            );
          }
          return (
            <Pressable
              key={x.id}
              onPress={() => onPress(x.id)}
              accessibilityRole="button"
              accessibilityLabel={`${x.name}, ${x.value}, ${x.share}`}
              accessibilityHint="Shows it month by month"
              style={({ pressed }) => [styles.row, line, pressed && { opacity: 0.5 }]}>
              {body}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { alignSelf: 'center', marginTop: 4, marginBottom: 6 },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: STROKE + 10 },
  total: { maxWidth: SIZE - STROKE * 2 - 20 },
  list: { marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1 },
  share: { minWidth: 36, textAlign: 'right' },
  value: { minWidth: 64, textAlign: 'right' },
});
