import assert from 'node:assert/strict';
import { test } from 'node:test';

import { glideAt, glideReading } from '../glide';

test('chart glide: the dot follows the finger along the line between entries', () => {
  const xs = [0, 100, 200];
  const ys = [50, 0, 100];
  const at = glideAt(xs, ys, 25)!;
  assert.equal(at.x, 25);
  assert.equal(at.y, 37.5);
  assert.equal(at.seg, 0);
  assert.equal(at.nearest, 0);
  const later = glideAt(xs, ys, 160)!;
  assert.equal(later.seg, 1);
  assert.equal(later.y, 60);
  assert.equal(later.nearest, 2);
  // Past either end, it stays on the end point.
  assert.equal(glideAt(xs, ys, -40)!.x, 0);
  assert.equal(glideAt(xs, ys, 999)!.y, 100);
});

test('chart glide: carried-over points shape the line but the dot stops at real entries', () => {
  const xs = [0, 100, 200, 300];
  const ys = [10, 10, 20, 20];
  const skip = (i: number) => i === 0 || i === 3;
  const at = glideAt(xs, ys, 30, skip)!;
  assert.equal(at.x, 100);
  assert.equal(at.nearest, 1);
  assert.equal(glideAt(xs, ys, 280, skip)!.x, 200);
  assert.deepEqual(glideAt([5], [5], 80), { x: 5, y: 5, seg: 0, t: 0, nearest: 0 });
  assert.equal(
    glideAt([0, 1], [0, 1], 0, () => true),
    null,
  );
});

test('chart glide: the label reads each day between entries, and the entry on its own day', () => {
  const points = [
    { day: 100, value: 1000 },
    { day: 110, value: 2000 },
  ];
  const read = (t: number) => glideReading(points, { seg: 0, t, nearest: t < 0.5 ? 0 : 1 });
  assert.deepEqual(read(0.05), { index: 0 });
  assert.deepEqual(read(0.3), { index: 0, between: { day: 103, value: 1300 } });
  assert.deepEqual(read(0.75), {
    index: 1,
    between: { day: 107, value: 1700 },
  });
  assert.deepEqual(read(1), { index: 1 });
  // Two updates on one day: the nearer one.
  const same = [
    { day: 100.25, value: 1 },
    { day: 100.5, value: 2 },
  ];
  assert.deepEqual(glideReading(same, { seg: 0, t: 0.7, nearest: 1 }), {
    index: 1,
  });
});
