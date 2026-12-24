import assert from 'node:assert/strict';
import { test } from 'node:test';

import { glideAt } from '../glide';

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
