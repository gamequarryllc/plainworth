import { useEffect, useId, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg';

import { gridlines } from '@/lib/axis';
import { haptics } from '@/lib/haptics';
import { useColors } from '@/theme';

import { useScrollLock } from './screen';
import { AXIS_WIDTH, useInYearPager } from './year-pager';
import { Text } from './text';

export interface Bar {
  /** The solid part, e.g. what was spent. */
  value: number;
  /**
   * A lighter bar the solid part sits in, e.g. what was earned: the light part
   * on top is what's left. When the value goes past it, the excess shows in red.
   */
  total?: number;
  label: string;
  accessibilityLabel?: string;
  /** Drawn light, to set the bar apart from the ones that matter. */
  faded?: boolean;
}

interface Props {
  bars: Bar[];
  height?: number;
  selected?: number | null;
  /** Leave out for a chart that only shows. */
  onSelect?: (index: number | null) => void;
  /** Labels for the gridlines on the right. Leave out to hide them (e.g. when amounts are hidden). */
  formatTick?: (value: number) => string;
  /** Draws a dashed line at this value, marked "avg", like Screen Time. */
  average?: number | null;
  /** The bars' color. Defaults to the chart blue. */
  color?: string;
  /**
   * For more bars than fit a label each (two years of months): only these
   * labels, each centered under its bar, in place of one per bar.
   */
  axisLabels?: { index: number; text: string }[];
  /** A dashed upright line just before this bar, labeled at the top, e.g. where spending started to climb. */
  marker?: { index: number; label: string } | null;
  /**
   * The amount the gridlines are figured from, in place of this chart's own
   * tallest bar: years side by side in a YearPager share one, so they line up.
   */
  scale?: number;
  /** No gridline labels on the right: a BarAxis beside the pager draws them once. */
  bare?: boolean;
}

/** Room on the right for the gridline labels. */
const AXIS = AXIS_WIDTH;
/** Space above the top gridline so its label isn't cut off. */
const TOP = 8;
const RADIUS = 4;
const LABEL_BOX = 48;

/**
 * A year of months as bars, drawn like the charts in Health and Settings › Battery:
 * one color, rounded at the top and square on the baseline, with light gridlines
 * labeled on the right. Tap a bar to select it, or drag across them to look.
 */
export function BarChart({
  bars,
  height = 150,
  selected = null,
  onSelect,
  formatTick,
  average,
  color,
  axisLabels,
  marker,
  scale,
  bare,
}: Props) {
  const c = useColors();
  const fill = color ?? c.bar;
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const axis = bare ? 0 : AXIS;
  const touch = useBarScrub(bars.length, Math.max(0, width - axis), selected, onSelect);
  const clipId = `bars${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const tops = bars.map((b) => Math.max(0, b.value, b.total ?? 0));
  const ticks = gridlines(scale ?? Math.max(...tops, average ?? 0, 0));
  const ceiling = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - axis);
  const plotH = height - TOP;
  const y = (v: number) => TOP + plotH - (v / ceiling) * plotH;
  const slot = plotW / bars.length;
  // Thin bars keep a gap between them even when years of months share the width.
  const barW = Math.min(18, Math.max(slot * 0.58, Math.min(4, slot * 0.75)));
  const avgY = average != null && average > 0 ? y(average) : null;
  // A gridline label that would sit on top of "avg" makes way for it.
  const shownTicks = ticks.filter((t) => avgY == null || Math.abs(y(t) - avgY) > 13);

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
                stroke={c.chartGrid}
                strokeWidth={StyleSheet.hairlineWidth}
              />
            ))}
            <Defs>
              {bars.map((_, i) => {
                const h = tops[i] > 0 ? Math.max(2, TOP + plotH - y(tops[i])) : 0;
                const x = i * slot + (slot - barW) / 2;
                return (
                  <ClipPath key={i} id={`${clipId}-${i}`}>
                    <Path d={roundedTop(x, barW, TOP + plotH, h)} />
                  </ClipPath>
                );
              })}
            </Defs>
            {bars.map((b, i) => {
              if (tops[i] <= 0) return null;
              const x = i * slot;
              const base = TOP + plotH;
              const value = Math.max(0, b.value);
              const total = Math.max(0, b.total ?? 0);
              // Each bar is clipped to its rounded outline, so the parts are plain rectangles.
              return (
                <G key={i} clipPath={`url(#${clipId}-${i})`} opacity={barOpacity(i, selected, b.faded)}>
                  {total === 0 ? (
                    <Rect x={x} y={0} width={slot} height={base} fill={fill} />
                  ) : (
                    <>
                      <Rect x={x} y={0} width={slot} height={base} fill={c.barMuted} />
                      {value > 0 ? (
                        <Rect x={x} y={y(Math.min(value, total))} width={slot} height={base} fill={fill} />
                      ) : null}
                      {value > total ? <Rect x={x} y={0} width={slot} height={y(total)} fill={c.down} /> : null}
                    </>
                  )}
                </G>
              );
            })}
            {marker ? (
              <Line
                x1={marker.index * slot}
                x2={marker.index * slot}
                y1={2}
                y2={TOP + plotH}
                stroke={c.secondary}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            ) : null}
            {avgY != null ? (
              <Line x1={0} x2={plotW} y1={avgY} y2={avgY} stroke={c.secondary} strokeWidth={1} strokeDasharray="4 3" />
            ) : null}
          </Svg>
        ) : null}
        {marker && width > 0 ? (
          <Text
            variant="caption"
            weight="600"
            color="secondary"
            numberOfLines={1}
            style={[styles.marker, marker.index * slot > plotW * 0.6 ? { right: axis + plotW - marker.index * slot + 4 } : { left: marker.index * slot + 4 }]}>
            {marker.label}
          </Text>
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
                style={[styles.tick, { top: y(t) - 7, left: plotW + 6 }]}>
                {formatTick(t)}
              </Text>
            ))
          : null}
        <View style={[styles.hitRow, { width: plotW }]} {...(onSelect ? touch : null)}>
          {bars.map((b, i) =>
            onSelect ? (
              <View
                key={i}
                style={styles.hit}
                pointerEvents="none"
                accessible
                accessibilityRole="button"
                accessibilityLabel={b.accessibilityLabel ?? b.label}
                accessibilityState={{ selected: selected === i }}
                onAccessibilityTap={() => onSelect(selected === i ? null : i)}
              />
            ) : (
              <View key={i} style={styles.hit} accessible accessibilityLabel={b.accessibilityLabel ?? b.label} />
            ),
          )}
        </View>
      </View>
      {axisLabels ? (
        <View style={[styles.axisRow, { marginRight: axis }]}>
          {width > 0
            ? axisLabels.map((l) => {
                const center = l.index * slot + slot / 2;
                const left = Math.min(Math.max(center - LABEL_BOX / 2, 0), plotW - LABEL_BOX);
                const align = left === 0 ? 'left' : left === plotW - LABEL_BOX ? 'right' : 'center';
                return (
                  <Text
                    key={l.index}
                    variant="caption"
                    weight={selected === l.index ? '700' : '500'}
                    color={selected === l.index ? 'text' : 'secondary'}
                    align={align}
                    numberOfLines={1}
                    style={[styles.axisLabel, { left }]}>
                    {l.text}
                  </Text>
                );
              })
            : null}
        </View>
      ) : (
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
      )}
    </View>
  );
}

/**
 * The gridline labels of a bare BarChart, drawn once beside a YearPager so
 * they stay put while the years slide under them. Same `scale` and `height`
 * as the charts, and the year on screen's `average` for its "avg".
 */
export function BarAxis({
  scale,
  height = 150,
  formatTick,
  average,
}: {
  scale: number;
  height?: number;
  formatTick?: (value: number) => string;
  average?: number | null;
}) {
  const ticks = gridlines(scale);
  const ceiling = ticks[ticks.length - 1];
  const plotH = height - TOP;
  const y = (v: number) => TOP + plotH - (v / ceiling) * plotH;
  const avgY = average != null && average > 0 ? y(average) : null;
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
            <Text
              key={t}
              variant="caption"
              color="secondary"
              tabular
              numberOfLines={1}
              style={[styles.tick, { top: y(t) - 7, left: 6 }]}>
              {formatTick(t)}
            </Text>
          ))
        : null}
    </View>
  );
}

/**
 * A tapped bar shows in full, even a faded one, and the rest step back.
 * Faded bars step back further, so they stay apart from the others.
 */
function barOpacity(i: number, selected: number | null, faded?: boolean): number {
  if (selected === i) return 1;
  if (selected != null) return faded ? 0.15 : 0.3;
  return faded ? 0.35 : 1;
}

/** How far a finger moves sideways before the page stops scrolling, how long a hold does the same, and how far up or down cancels the hold. */
const SIDEWAYS = 5;
const HOLD_MS = 250;
const UPDOWN = 8;

/**
 * Tap a bar to select it (tap it again to let go), or drag across the bars
 * or hold one to look, like the charts in Health. A drag or a hold is a look,
 * not a choice: when the finger lifts the selection clears, so there's no thin
 * bar to find and tap to get the chart back. Sideways drags keep the page still.
 */
export function useBarScrub(
  count: number,
  plotW: number,
  selected: number | null,
  onSelect: ((index: number | null) => void) | undefined,
) {
  const lockScroll = useScrollLock();
  // In a row of years, a sideways swipe turns to another year: only a hold starts a drag across the bars.
  const paged = useInYearPager();
  const state = useRef({
    x: 0,
    y: 0,
    locked: false,
    /** Dragged or held, not just tapped: the finger was there to look. */
    looked: false,
    moved: false,
    current: null as number | null,
    before: null as number | null,
    timer: null as ReturnType<typeof setTimeout> | null,
    /** Where the finger landed, for a pager's tap or hold. */
    landed: 0,
  });
  const stopTimer = () => {
    if (state.current.timer) clearTimeout(state.current.timer);
    state.current.timer = null;
  };
  const lock = () => {
    stopTimer();
    state.current.looked = true;
    if (state.current.locked) return;
    state.current.locked = true;
    lockScroll(true);
    // In a pager nothing lit up when the finger landed: the hold lights the bar under it now.
    if (paged) pick(atX(state.current.landed));
  };
  const unlock = () => {
    stopTimer();
    if (!state.current.locked) return;
    state.current.locked = false;
    lockScroll(false);
  };
  useEffect(() => unlock, []); // eslint-disable-line react-hooks/exhaustive-deps

  const atX = (x: number) => Math.min(count - 1, Math.max(0, Math.floor((x / Math.max(plotW, 1)) * count)));
  const at = (e: GestureResponderEvent) => atX(e.nativeEvent.locationX);
  const pick = (i: number) => {
    if (i === state.current.current) return;
    state.current.current = i;
    haptics.selection();
    onSelect?.(i);
  };
  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => !state.current.locked,
    onResponderGrant: (e: GestureResponderEvent) => {
      const s = state.current;
      s.x = e.nativeEvent.pageX;
      s.y = e.nativeEvent.pageY;
      s.moved = false;
      s.looked = false;
      s.before = selected;
      s.current = selected;
      s.landed = e.nativeEvent.locationX;
      stopTimer();
      s.timer = setTimeout(lock, HOLD_MS);
      // In a pager the finger may be starting a swipe: wait for a tap or a hold, so no bar flashes as it slides.
      if (!paged) pick(at(e));
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const s = state.current;
      if (!s.locked) {
        const dx = Math.abs(e.nativeEvent.pageX - s.x);
        const dy = Math.abs(e.nativeEvent.pageY - s.y);
        if (dx > SIDEWAYS && dx >= dy && !paged) lock();
        else if (paged && dx > SIDEWAYS) stopTimer();
        else if (dy > UPDOWN) stopTimer();
        // Swiping to another year: the bars stay as they were until a hold.
        if (paged) return;
      }
      const i = at(e);
      if (i !== s.current) s.moved = s.looked = true;
      pick(i);
    },
    onResponderRelease: () => {
      const s = state.current;
      if (paged && !s.looked) {
        // A tap: select the bar, or let go of it when it was already selected.
        stopTimer();
        const i = atX(s.landed);
        haptics.selection();
        onSelect?.(i === s.before ? null : i);
        s.current = null;
        return;
      }
      unlock();
      // Lifting after a drag or a hold clears it, and so does a tap on the bar that was already selected.
      if (s.current != null && (s.looked || s.current === s.before)) {
        if (!s.looked) haptics.selection();
        onSelect?.(null);
      }
      s.current = null;
    },
    // The page took over to scroll: put back what was selected before the finger landed.
    onResponderTerminate: () => {
      const s = state.current;
      unlock();
      if (s.current !== s.before) onSelect?.(s.before);
      s.current = null;
    },
  };
}

/** A bar standing on `base`, `h` tall, rounded at the top only. */
export function roundedTop(x: number, w: number, base: number, h: number): string {
  const r = Math.min(RADIUS, w / 2, h);
  const top = base - h;
  const f = (n: number) => n.toFixed(2);
  return `M${f(x)},${f(base)}V${f(top + r)}A${r},${r} 0 0 1 ${f(x + r)},${f(top)}H${f(x + w - r)}A${r},${r} 0 0 1 ${f(x + w)},${f(top + r)}V${f(base)}Z`;
}

const styles = StyleSheet.create({
  hitRow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  hit: {
    flex: 1,
  },
  marker: {
    position: 'absolute',
    top: -4,
  },
  tick: {
    position: 'absolute',
    width: AXIS - 6,
  },
  labels: {
    flexDirection: 'row',
    marginTop: 6,
  },
  axisRow: {
    height: 14,
    marginTop: 6,
  },
  axisLabel: {
    position: 'absolute',
    top: 0,
    width: LABEL_BOX,
  },
  label: {
    flex: 1,
  },
});
