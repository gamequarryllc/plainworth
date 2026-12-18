/**
 * Dragging a finger along a chart: the dot glides along the drawn line between
 * entries instead of jumping from one entry to the next, like a chart with a
 * point for every day.
 */

export interface GlideAt {
  /** Where the dot sits: the finger's x, kept between the first and last points it can land on. */
  x: number;
  y: number;
  /** The segment the dot is on, from point `seg` to point `seg + 1`, and how far along it (0 to 1). */
  seg: number;
  t: number;
  /** The point closest to the dot. */
  nearest: number;
}

/**
 * Where a finger at `px` lands on the line through (xs[i], ys[i]). Points that
 * `skip` rejects (carried-over values) still shape the line but the dot stops
 * short of them at either end. Null when there's nothing to land on.
 */
export function glideAt(xs: number[], ys: number[], px: number, skip?: (i: number) => boolean): GlideAt | null {
  let first = -1;
  let last = -1;
  for (let i = 0; i < xs.length; i++) {
    if (skip?.(i)) continue;
    if (first < 0) first = i;
    last = i;
  }
  if (first < 0) return null;
  if (first === last) return { x: xs[first], y: ys[first], seg: first, t: 0, nearest: first };
  const x = Math.min(Math.max(px, xs[first]), xs[last]);
  let seg = first;
  while (seg < last - 1 && x > xs[seg + 1]) seg++;
  const span = xs[seg + 1] - xs[seg];
  const t = span > 0 ? Math.min(Math.max((x - xs[seg]) / span, 0), 1) : 0;
  return {
    x,
    y: ys[seg] + (ys[seg + 1] - ys[seg]) * t,
    seg,
    t,
    nearest: t < 0.5 ? seg : seg + 1,
  };
}

/**
 * What the label reads at a spot between two entries: the entry itself on its
 * own day, and on the days in between, that day and the line's value there.
 * `day` may have fractions (several updates on one day).
 */
export function glideReading(
  points: { day: number; value: number }[],
  at: Pick<GlideAt, 'seg' | 't' | 'nearest'>,
): { index: number; between?: { day: number; value: number } } {
  const a = points[at.seg];
  const b = points[at.seg + 1];
  if (!a || !b) return { index: at.nearest };
  const day = Math.floor(a.day + (b.day - a.day) * at.t);
  const dayA = Math.floor(a.day);
  const dayB = Math.floor(b.day);
  if (day === dayA && day === dayB) return { index: at.nearest };
  if (day <= dayA) return { index: at.seg };
  if (day >= dayB) return { index: at.seg + 1 };
  const u = (day - a.day) / (b.day - a.day);
  return {
    index: at.nearest,
    between: { day, value: Math.round(a.value + (b.value - a.value) * u) },
  };
}
