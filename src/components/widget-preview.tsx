import { StyleSheet, useColorScheme, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Tone, WidgetSnapshot } from '@/lib/widgets';

import { Text } from './text';

/**
 * The large "At a Glance" home screen widget, drawn in the app from the same
 * numbers the widget gets. Mirrors GlanceView in targets/widgets/Widgets.swift
 * and the sizes and colors in Parts.swift; change them together.
 */

const LIGHT = {
  surface: '#FFFFFF', text: '#111113', secondary: '#5F5F66', track: '#E6E7EC',
  gain: '#18803A', loss: '#C4291C', green: '#34C759', red: '#FF3B30',
};
const DARK = {
  surface: '#1C1C1E', text: '#FFFFFF', secondary: '#A4A4AC', track: '#333338',
  gain: '#30D158', loss: '#FF453A', green: '#30D158', red: '#FF453A',
};

/** The large widget on a 6.9-inch iPhone, in points. */
export const GLANCE_SIZE = { width: 364, height: 382 };

export function GlanceWidget({ snap, width }: { snap: WidgetSnapshot; width: number }) {
  const P = useColorScheme() === 'dark' ? DARK : LIGHT;
  const word = (t: Tone) => (t > 0 ? P.gain : t < 0 ? P.loss : P.secondary);
  const scale = width / GLANCE_SIZE.width;
  const height = GLANCE_SIZE.height * scale;
  const pad = 16 * scale;
  const s = snap;
  const pace = s.goal.reachYear ? `${s.goal.reachYear} at your pace` : '';
  const goalLine = [s.goal.status, pace].filter(Boolean).join(' · ');
  const lineColor = s.net.spanTone < 0 ? P.red : P.green;

  return (
    <View style={[styles.box, { width, height, padding: pad, borderRadius: 22 * scale, backgroundColor: P.surface }]}>
      <Cap P={P} scale={scale} text="Net Worth" />
      <View style={[styles.row, { marginTop: 4 * scale, gap: 10 * scale }]}>
        <Amt P={P} scale={scale} text={s.net.value} size={30} />
        <Cap P={P} scale={scale} text={s.net.month} color={word(s.net.monthTone)} />
      </View>
      <View style={{ flex: 1, marginTop: 10 * scale }}>
        <Line xs={s.net.lineX} ys={s.net.lineY} color={lineColor} width={width - pad * 2} />
      </View>
      <View style={{ marginTop: 14 * scale }}>
        <View style={{ height: 1, backgroundColor: P.track }} />
      </View>
      <View style={[styles.split, { marginTop: 12 * scale, gap: 16 * scale }]}>
        <View style={{ flex: 1, gap: 2 * scale }}>
          <Cap P={P} scale={scale} text={`${s.spend.month} spent`} />
          <Amt P={P} scale={scale} text={s.spend.spent} size={20} />
        </View>
        <View style={{ flex: 1, gap: 2 * scale }}>
          <Cap P={P} scale={scale} text={s.spend.savedLabel || 'Saved'} />
          <Amt P={P} scale={scale} text={s.spend.saved || '—'} size={20} color={s.spend.saved ? word(s.spend.savedTone) : P.secondary} />
        </View>
      </View>
      <View style={{ marginTop: 12 * scale }}>
        <View style={{ height: 1, backgroundColor: P.track }} />
      </View>
      <View style={[styles.split, { marginTop: 12 * scale }]}>
        <Cap P={P} scale={scale} text={`Goal · ${s.goal.label}`} />
        <Cap P={P} scale={scale} text={s.goal.percent} />
      </View>
      <View style={[styles.bar, { marginTop: 8 * scale, height: 10 * scale, backgroundColor: P.track }]}>
        <View
          style={{
            height: '100%',
            width: `${Math.max(Math.min(s.goal.progress, 1), 0.03) * 100}%`,
            borderRadius: 5 * scale,
            backgroundColor: P.green,
          }}
        />
      </View>
      <View style={{ marginTop: 10 * scale }}>
        <Cap P={P} scale={scale} text={goalLine} color={word(s.goal.statusTone)} />
      </View>
    </View>
  );
}

type Palette = typeof DARK;

function Cap({ P, scale, text, color = P.secondary }: { P: Palette; scale: number; text: string; color?: string }) {
  return (
    <Text style={{ fontSize: 12 * scale, fontWeight: '600', color }} numberOfLines={1} maxFontSizeMultiplier={1}>
      {text}
    </Text>
  );
}

function Amt({ P, scale, text, size, color = P.text }: { P: Palette; scale: number; text: string; size: number; color?: string }) {
  return (
    <Text
      style={{ fontSize: size * scale, lineHeight: size * scale * 1.2, fontWeight: '700', letterSpacing: -0.5, color }}
      numberOfLines={1}
      adjustsFontSizeToFit
      maxFontSizeMultiplier={1}>
      {text}
    </Text>
  );
}

function Line({ xs, ys, color, width }: { xs: number[]; ys: number[]; color: string; width: number }) {
  const height = 120;
  const n = Math.min(xs.length, ys.length);
  const inset = 2;
  const pts = Array.from({ length: n }, (_, i) => [inset + xs[i] * (width - inset * 2), inset + (1 - ys[i]) * (height - inset * 2)]);
  if (pts.length < 2) return null;
  const stroke = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const area = `${stroke}L${pts[pts.length - 1][0].toFixed(1)},${height}L${pts[0][0].toFixed(1)},${height}Z`;
  return (
    <Svg width={width} height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Path d={area} fill={color} fillOpacity={0.14} />
      <Path d={stroke} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  split: { flexDirection: 'row', justifyContent: 'space-between' },
  bar: { borderRadius: 999, overflow: 'hidden' },
});
