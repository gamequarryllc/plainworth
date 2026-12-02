import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { gridlines, timeAxis } from '@/lib/axis';
import { dayNumber, monthKey } from '@/lib/dates';
import type { Month } from '@/lib/insights';
import { useColors } from '@/theme';

import { Text } from './text';

/** Room on the right for the gridline labels. */
const AXIS = 44;
const PAD = 8;
const LABEL_BOX = 44;

const monthIndex = (m: Month) => m.year * 12 + m.month - 1;
const dayOf = (m: Month) => dayNumber(`${monthKey(m.year, m.month)}-01`);

/**
 * What's owed month by month, solid and shaded, then a dashed line down to
 * zero at the payoff date, with a dot where each debt in the payoff order
 * would be paid. Without a payoff date it's only the solid part.
 */
export function DebtChart({
  history,
  ahead,
  payoffs,
  height = 140,
  formatTicks,
  payoffLabel,
}: {
  history: (Month & { owed: number })[];
  /** The projection, month by month after the last of `history`. */
  ahead: (Month & { owed: number })[];
  /** When each debt would be paid off and how much is left owed after it, in order: the last is the payoff date. */
  payoffs: { month: Month; left: number }[];
  height?: number;
  /** Labels for the gridlines. Leave out to hide them (when amounts are hidden). */
  formatTicks?: (values: number[]) => string[];
  /** Beside the payoff dot, e.g. "Aug 2028". */
  payoffLabel?: string;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const [labelSize, setLabelSize] = useState({ w: 64, h: 16 });
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const plotW = Math.max(0, width - AXIS);
  if (!history.length) return null;

  const first = history[0];
  const now = history[history.length - 1];
  const end = payoffs.length ? payoffs[payoffs.length - 1].month : now;
  const span = Math.max(1, monthIndex(end) - monthIndex(first));
  const x = (m: Month) => ((monthIndex(m) - monthIndex(first)) / span) * plotW;
  const ticks = gridlines(Math.max(...history.map((h) => h.owed)));
  const top = ticks[ticks.length - 1];
  const plotH = height - PAD * 2;
  const y = (v: number) => PAD + (1 - v / top) * plotH;
  const tickText = formatTicks?.(ticks) ?? [];

  const line = history.map((h, i) => `${i ? 'L' : 'M'}${x(h).toFixed(2)},${y(h.owed).toFixed(2)}`).join('');
  const area = `${line}L${x(now).toFixed(2)},${y(0)}L${x(first).toFixed(2)},${y(0)}Z`;
  const dashed = ahead.length
    ? `M${x(now).toFixed(2)},${y(now.owed).toFixed(2)}` +
      ahead.map((p) => `L${x(p).toFixed(2)},${y(p.owed).toFixed(2)}`).join('')
    : null;
  const labels = timeAxis(dayOf(first), dayOf(end), plotW);
  const endX = x(end);
  const nowX = x(now);
  const nowY = y(now.owed);

  // Dots closer than this would sit on top of each other: the one drawn
  // later stands for both (the list below names every payoff anyway).
  const CLOSE = 9;
  const near = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by) < CLOSE;
  const between = payoffs
    .slice(0, -1)
    .map((p) => ({ cx: x(p.month), cy: y(p.left) }))
    .filter((d) => !payoffs.length || !near(d.cx, d.cy, endX, y(0)));
  const showNow = !between.some((d) => near(d.cx, d.cy, nowX, nowY)) && !(payoffs.length && near(nowX, nowY, endX, y(0)));

  // The payoff date goes above everything under it (the dashed line and the
  // dots), right-aligned to the payoff dot, so it never sits on a mark.
  const label = (() => {
    if (!payoffs.length || !payoffLabel) return null;
    const { w, h } = labelSize;
    const right = Math.min(endX + 4, plotW + AXIS);
    const left = right - w;
    let highest = y(0) - 5; // the payoff dot itself
    const pts = [...history, ...ahead].map((p) => ({ px: x(p), py: y(p.owed) }));
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1] ?? a;
      const lo = Math.max(left - 4, Math.min(a.px, b.px));
      const hi = Math.min(right + 4, Math.max(a.px, b.px));
      if (lo > hi) continue;
      const at = (px: number) => (b.px === a.px ? Math.min(a.py, b.py) : a.py + ((px - a.px) / (b.px - a.px)) * (b.py - a.py));
      highest = Math.min(highest, at(lo), at(hi));
    }
    for (const d of between) if (d.cx >= left - 6 && d.cx <= right + 6) highest = Math.min(highest, d.cy - 4);
    const top = highest - 6 - h;
    if (top >= 0) return { top, right };
    // No room above (a steep drop near the end): tuck it under the line, left of the dot.
    return { top: y(0) - h - 2, right: endX - 10 };
  })();

  return (
    <View>
      <View style={{ height }} onLayout={onLayout}>
        {width > 0 ? (
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            {ticks.map((t) => (
              <Line key={t} x1={0} x2={plotW} y1={y(t)} y2={y(t)} stroke={c.chartGrid} strokeWidth={1} strokeDasharray="3,4" />
            ))}
            <Path d={area} fill={c.down} opacity={0.16} />
            <Path d={line} stroke={c.down} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {dashed ? (
              <Path d={dashed} stroke={c.down} strokeWidth={2} fill="none" strokeDasharray="5,4" opacity={0.75} strokeLinejoin="round" />
            ) : null}
            {showNow ? <Circle cx={nowX} cy={nowY} r={4} fill={c.down} /> : null}
            {between.map((d, i) => (
              <Circle key={i} cx={d.cx} cy={d.cy} r={3.5} fill={c.card} stroke={c.text} strokeWidth={1.5} />
            ))}
            {payoffs.length ? <Circle cx={endX} cy={y(0)} r={5} fill={c.up} /> : null}
          </Svg>
        ) : null}
        {width > 0
          ? tickText.map((text, i) => (
              <Text
                key={ticks[i]}
                variant="caption"
                color="secondary"
                tabular
                numberOfLines={1}
                style={[styles.tick, { top: y(ticks[i]) - 7, left: plotW + 6 }]}>
                {text}
              </Text>
            ))
          : null}
        {width > 0 && label ? (
          <Text
            variant="caption"
            weight="600"
            color="up"
            numberOfLines={1}
            onLayout={(e) => {
              const { width: w, height: h } = e.nativeEvent.layout;
              if (Math.abs(w - labelSize.w) > 0.5 || Math.abs(h - labelSize.h) > 0.5) setLabelSize({ w, h });
            }}
            style={[styles.payoff, { top: label.top, right: AXIS + plotW - label.right }]}>
            {payoffLabel}
          </Text>
        ) : null}
      </View>
      <View style={[styles.axis, { marginRight: AXIS }]} pointerEvents="none">
        {labels.map((l) => (
          <Text
            key={`${l.from}-${l.text}`}
            variant="caption"
            color="secondary"
            align="center"
            numberOfLines={1}
            style={[styles.label, { left: l.x - LABEL_BOX / 2 }]}>
            {l.text}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tick: { position: 'absolute', width: AXIS - 6 },
  payoff: { position: 'absolute' },
  axis: { height: 13, marginTop: 6 },
  label: { position: 'absolute', top: 0, width: LABEL_BOX },
});
