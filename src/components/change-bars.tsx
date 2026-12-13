import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { gridlines } from '@/lib/axis';
import { useColors } from '@/theme';

import { BAR_RADIUS, barOpacity, barWidth, roundedTop, useBarScrub } from './bar-chart';
import { Text } from './text';
import { AXIS_WIDTH } from './year-pager';

export interface ChangeBar {
  /** Up or down; null for a month with nothing to show. */
  value: number | null;
  label: string;
  accessibilityLabel?: string;
  /** Drawn light: the month still going. */
  faded?: boolean;
}

/** Room on the right for the gridline labels, as in BarChart. */
const AXIS = AXIS_WIDTH;
const PAD = 8;

/**
 * Months as bars that go up from a zero line in green or down from it in red,
 * like the BarChart they sit beside: gridlines labeled on the right, a dashed
 * "avg" line, tap or drag to look.
 */
export function ChangeBars({
  bars,
  height = 150,
  selected = null,
  onSelect,
  formatTick,
  average,
  scale,
  bare,
}: {
  bars: ChangeBar[];
  height?: number;
  selected?: number | null;
  onSelect?: (index: number | null) => void;
  /** Labels for the gridlines. Leave out to hide them (when amounts are hidden). */
  formatTick?: (value: number) => string;
  average?: number | null;
  /** The biggest rise and drop the gridlines are figured from: years side by side in a YearPager share them, so they line up. */
  scale?: ChangeScale;
  /** No gridline labels on the right: a ChangeAxis beside the pager draws them once. */
  bare?: boolean;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const axis = bare ? 0 : AXIS;
  const plotW = Math.max(0, width - axis);
  const touch = useBarScrub(bars.length, plotW, selected, onSelect);

  const { ticks, y } = changeTicks(scale ?? changeScale(bars, average), height);
  const zero = y(0);
  const slot = plotW / bars.length;
  const barW = barWidth(slot);
  const avgY = average != null && Math.round(average / 100) !== 0 ? y(average) : null;
  const shownTicks = ticks.filter((t) => avgY == null || Math.abs(y(t) - avgY) > 13);

  const opacity = (i: number) => barOpacity(i, selected, bars[i].faded);

  return (
    <View>
      <View style={{ height }} onLayout={onLayout}>
        {width > 0 ? (
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            {ticks.map((t) => (
              <Line
                key={t}
                x1={0}
                x2={plotW}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? c.tertiary : c.chartGrid}
                strokeWidth={t === 0 ? 1 : StyleSheet.hairlineWidth}
              />
            ))}
            {bars.map((b, i) => {
              if (b.value == null || Math.round(b.value / 100) === 0) return null;
              const x = i * slot + (slot - barW) / 2;
              const h = Math.max(2, Math.abs(y(b.value) - zero));
              const d = b.value > 0 ? roundedTop(x, barW, zero, h) : roundedBottom(x, barW, zero, h);
              return <Path key={i} d={d} fill={b.value > 0 ? c.up : c.down} opacity={opacity(i)} />;
            })}
            {avgY != null ? (
              <Line x1={0} x2={plotW} y1={avgY} y2={avgY} stroke={c.secondary} strokeWidth={1} strokeDasharray="4 3" />
            ) : null}
          </Svg>
        ) : null}
        {avgY != null && width > 0 && !bare ? (
          <Text variant="caption" weight="600" color="secondary" style={[styles.tick, { top: avgY - 7, left: plotW + 6 }]}>
            avg
          </Text>
        ) : null}
        {formatTick && width > 0 && !bare
          ? shownTicks.map((t) => (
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
          {bars.map((b, i) => (
            <View
              key={i}
              style={styles.hit}
              pointerEvents="none"
              accessible
              accessibilityRole={onSelect ? 'button' : undefined}
              accessibilityLabel={b.accessibilityLabel ?? b.label}
              accessibilityState={onSelect ? { selected: selected === i } : undefined}
              onAccessibilityTap={onSelect ? () => onSelect(selected === i ? null : i) : undefined}
            />
          ))}
        </View>
      </View>
      <View style={[styles.labels, { marginRight: axis }]}>
        {bars.map((b, i) => (
          <Text
            key={i}
            variant="caption"
            weight={selected === i ? '700' : '500'}
            color={selected === i ? 'text' : 'secondary'}
            align="center"
            style={styles.label}>
            {b.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

export interface ChangeScale {
  up: number;
  down: number;
}

/** The biggest rise and drop among these bars (and their average), for `scale`. */
export function changeScale(bars: ChangeBar[], average?: number | null): ChangeScale {
  const values = bars.map((b) => b.value ?? 0);
  return {
    up: Math.max(0, ...values, average ?? 0),
    down: Math.max(0, ...values.map((v) => -v), -(average ?? 0)),
  };
}

function changeTicks({ up: maxUp, down: maxDown }: ChangeScale, height: number) {
  // One step for both sides, so the gridlines above and below zero are even.
  const up = gridlines(Math.max(maxUp, maxDown * 0.25));
  const step = up[1] - up[0];
  const downSteps = maxDown > 0 ? Math.ceil(maxDown / step) : 0;
  const ticks = [...Array.from({ length: downSteps }, (_, i) => -(downSteps - i) * step), ...up];
  const top = ticks[ticks.length - 1];
  const bottom = ticks[0];
  const plotH = height - PAD * 2;
  const y = (v: number) => PAD + ((top - v) / (top - bottom)) * plotH;
  return { ticks, y };
}

/** The gridline labels of bare ChangeBars, drawn once beside a YearPager. */
export function ChangeAxis({
  scale,
  height = 150,
  formatTick,
  average,
}: {
  scale: ChangeScale;
  height?: number;
  formatTick?: (value: number) => string;
  average?: number | null;
}) {
  const { ticks, y } = changeTicks(scale, height);
  const avgY = average != null && Math.round(average / 100) !== 0 ? y(average) : null;
  const shownTicks = ticks.filter((t) => avgY == null || Math.abs(y(t) - avgY) > 13);
  return (
    <View style={{ width: AXIS, height }} pointerEvents="none">
      {avgY != null ? (
        <Text variant="caption" weight="600" color="secondary" style={[styles.tick, { top: avgY - 7, left: 6 }]}>
          avg
        </Text>
      ) : null}
      {formatTick
        ? shownTicks.map((t) => (
            <Text key={t} variant="caption" color="secondary" tabular numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.tick, { top: y(t) - 7, left: 6 }]}>
              {formatTick(t)}
            </Text>
          ))
        : null}
    </View>
  );
}

/** A bar hanging down from `base`, `h` tall, rounded at the bottom only. */
function roundedBottom(x: number, w: number, base: number, h: number): string {
  const r = Math.min(BAR_RADIUS, w / 2, h);
  const end = base + h;
  const f = (n: number) => n.toFixed(2);
  return `M${f(x)},${f(base)}V${f(end - r)}A${r},${r} 0 0 0 ${f(x + r)},${f(end)}H${f(x + w - r)}A${r},${r} 0 0 0 ${f(x + w)},${f(end - r)}V${f(base)}Z`;
}

const styles = StyleSheet.create({
  hitRow: { position: 'absolute', top: 0, bottom: 0, left: 0, flexDirection: 'row' },
  hit: { flex: 1 },
  tick: { position: 'absolute', width: AXIS - 6 },
  labels: { flexDirection: 'row', marginTop: 6 },
  label: { flex: 1 },
});
