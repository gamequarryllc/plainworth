import { Pressable, StyleSheet, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useColors } from '@/theme';

import { barOpacity } from './bar-chart';
import { Text } from './text';

export interface ChangeRow {
  /** Which month of the year (0 to 11), what `onSelect` gets back. */
  index: number;
  name: string;
  value: number;
  /** The amount as shown, signed. */
  amount: string;
  faded?: boolean;
}

/**
 * Months as rows, newest first, the way Screen Time lists its days: the name,
 * a thin bar out from a center line (right and green for up, left and red for
 * down), and the exact amount. With no month down, bars start at the left. Tap a row to make it the headline.
 */
export function ChangeList({
  rows,
  selected = null,
  onSelect,
}: {
  rows: ChangeRow[];
  selected?: number | null;
  onSelect?: (index: number | null) => void;
}) {
  const c = useColors();
  const most = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  // With no month down, the bars get the whole width instead of half of it.
  const anyDown = rows.some((r) => Math.round(r.value / 100) < 0);
  return (
    <View>
      {rows.map((r) => {
        const share = Math.abs(r.value) / most;
        const up = r.value >= 0;
        const zero = Math.round(r.value / 100) === 0;
        const dim = selected != null && selected !== r.index;
        const body = (
          <>
            <Text variant="subheadline" color={selected === r.index ? 'text' : 'secondary'} weight={selected === r.index ? '600' : '400'} style={styles.name}>
              {r.name}
            </Text>
            <View style={styles.track}>
              <View style={anyDown ? styles.half : null}>
                {!up && !zero ? (
                  <View style={[styles.bar, styles.left, { width: `${Math.max(2, share * 100)}%`, backgroundColor: c.down, opacity: barOpacity(r.index, selected, r.faded) }]} />
                ) : null}
              </View>
              <View style={[styles.center, { backgroundColor: c.tertiary }]} />
              <View style={styles.half}>
                {up && !zero ? (
                  <View style={[styles.bar, { width: `${Math.max(2, share * 100)}%`, backgroundColor: c.up, opacity: barOpacity(r.index, selected, r.faded) }]} />
                ) : null}
              </View>
            </View>
            <Text variant="subheadline" tabular align="right" color={zero ? 'text' : up ? 'text' : 'down'} style={[styles.amount, dim && styles.dim]}>
              {r.amount}
            </Text>
          </>
        );
        if (!onSelect) return <View key={r.index} style={styles.row}>{body}</View>;
        return (
          <Pressable
            key={r.index}
            onPress={() => {
              haptics.selection();
              onSelect(selected === r.index ? null : r.index);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${r.name}, ${r.amount}`}
            accessibilityState={{ selected: selected === r.index }}
            style={styles.row}>
            {body}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: 28, gap: 10 },
  name: { width: 36 },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 14 },
  half: { flex: 1, flexDirection: 'row' },
  left: { marginLeft: 'auto' },
  center: { width: StyleSheet.hairlineWidth * 2, height: 14 },
  bar: { height: 8, borderRadius: 3 },
  amount: { minWidth: 80 },
  dim: { opacity: 0.5 },
});
