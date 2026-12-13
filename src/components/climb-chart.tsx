import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import { valueTicks } from '@/lib/axis';
import { useColors } from '@/theme';

import { BAR_RADIUS, barOpacity, barWidth, useBarScrub } from './bar-chart';
import { Text } from './text';
import { AXIS_WIDTH } from './year-pager';

export interface ClimbStep {
  /** Where the month started and ended; null for a month with nothing to show. */
  from: number;
  to: number;
  /** Drawn light: the month still going. */
  faded?: boolean;
  accessibilityLabel?: string;
}

const AXIS = AXIS_WIDTH;
const PAD = 8;

/**
 * A waterfall: each month is a bar that starts where the month before ended
 * and steps up (green) or down (red) to where it ended, so the bars climb
 * through the year. A dotted line carries each level to the next month.
 * Gridlines on the right like ChangeBars; tap or drag to look.
 */
export function ClimbChart({
  steps,
  labels,
  height = 150,
  selected = null,
  onSelect,
  formatTick,
}: {
  steps: (ClimbStep | null)[];
  labels: string[];
  height?: number;
  selected?: number | null;
  onSelect?: (index: number | null) => void;
  /** Labels for the gridlines. Leave out to hide them (when amounts are hidden). */
  formatTick?: (value: number) => string;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const plotW = Math.max(0, width - AXIS);
  const touch = useBarScrub(steps.length, plotW, selected, onSelect);

  const levels = steps.flatMap((s) => (s ? [s.from, s.to] : []));
  const ticks = levels.length ? valueTicks(Math.min(...levels), Math.max(...levels)) : [0, 1];
  const top = ticks[ticks.length - 1];
  const bottom = ticks[0];
  const y = (v: number) => PAD + ((top - v) / (top - bottom || 1)) * (height - PAD * 2);
  const slot = plotW / steps.length;
  const barW = barWidth(slot);

  return (
    <View>
      <View style={{ height }} onLayout={onLayout}>
        {width > 0 ? (
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            {ticks.map((t) => (
              <Line key={t} x1={0} x2={plotW} y1={y(t)} y2={y(t)} stroke={c.chartGrid} strokeWidth={StyleSheet.hairlineWidth} />
            ))}
            {steps.map((s, i) => {
              if (!s) return null;
              const x = i * slot + (slot - barW) / 2;
              const next = steps.slice(i + 1).findIndex((n) => n != null);
              const h = Math.max(2, Math.abs(y(s.from) - y(s.to)));
              const up = s.to >= s.from;
              const o = barOpacity(i, selected, s.faded);
              return [
                <Rect
                  key={`b${i}`}
                  x={x}
                  y={Math.min(y(s.from), y(s.to))}
                  width={barW}
                  height={h}
                  rx={Math.min(BAR_RADIUS / 2, barW / 2, h / 2)}
                  fill={up ? c.up : c.down}
                  opacity={o}
                />,
                next >= 0 ? (
                  <Line
                    key={`l${i}`}
                    x1={x + barW}
                    x2={(i + 1 + next) * slot + (slot - barW) / 2}
                    y1={y(s.to)}
                    y2={y(s.to)}
                    stroke={c.tertiary}
                    strokeWidth={1}
                    strokeDasharray="2 2"
                    opacity={selected == null ? 1 : 0.4}
                  />
                ) : null,
              ];
            })}
          </Svg>
        ) : null}
        {formatTick && width > 0
          ? ticks.map((t) => (
              <Text
                key={t}
                variant="caption"
                color="secondary"
                tabular
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={[styles.tick, { top: y(t) - 7, left: plotW + 6 }]}>
                {formatTick(t)}
              </Text>
            ))
          : null}
        <View style={[styles.hitRow, { width: plotW }]} {...(onSelect ? touch : null)}>
          {steps.map((s, i) => (
            <View
              key={i}
              style={styles.hit}
              pointerEvents="none"
              accessible
              accessibilityRole={onSelect ? 'button' : undefined}
              accessibilityLabel={s?.accessibilityLabel ?? labels[i]}
              accessibilityState={onSelect ? { selected: selected === i } : undefined}
              onAccessibilityTap={onSelect ? () => onSelect(selected === i ? null : i) : undefined}
            />
          ))}
        </View>
      </View>
      <View style={[styles.labels, { marginRight: AXIS }]}>
        {labels.map((l, i) => (
          <Text
            key={i}
            variant="caption"
            weight={selected === i ? '700' : '500'}
            color={selected === i ? 'text' : 'secondary'}
            align="center"
            style={styles.label}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hitRow: { position: 'absolute', top: 0, bottom: 0, left: 0, flexDirection: 'row' },
  hit: { flex: 1 },
  tick: { position: 'absolute', width: AXIS - 6 },
  labels: { flexDirection: 'row', marginTop: 6 },
  label: { flex: 1 },
});
