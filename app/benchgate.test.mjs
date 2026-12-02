// Copyright (c) 2026 Paul Butcher. All rights reserved.
// Released under Apache 2.0 license as described in the file LICENSE.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calibration, columns, regressions } from './benchgate.mjs';

const row = ['Inkproof', 100, 50, [10, 20, 30, 40], [5, 3], [1, 2, 3, 4], null, { gzipKB: 40, wasmMB: 2, frameMs: { p50: 8, p95: 9 } }];

test('columns sums the split columns and leaves unmeasured ones null', () => {
  const c = columns(row, 1);
  assert.equal(c.load, 100);
  assert.equal(c.move, 10);
  assert.equal(c.toggle, null);
  assert.equal(c.heapPeakMB, 5);
});

test('a column fails only beyond 10% worse, and names page, browser, column and both values', () => {
  const m = columns(row, 1);
  assert.deepEqual(regressions('webkit', 'Inkproof', m, { done: 46 }), []);
  const bad = regressions('webkit', 'Inkproof', m, { done: 40, load: 100 });
  assert.equal(bad.length, 1);
  assert.match(bad[0], /Inkproof in webkit: done is 50\.00, baseline 40/);
});

test('a gated column that was not measured fails, an ungated one is ignored', () => {
  assert.equal(regressions('safari', 'Inkproof', columns(row, 1), { toggle: 10 }).length, 1);
  assert.deepEqual(regressions('safari', 'Inkproof', columns(row, 1), {}), []);
});

test('timed columns are ratios to the calibration, so a uniformly slower machine does not regress', () => {
  const slow = row.map(v => v);
  slow[2] = 100; slow[3] = [20, 40, 60, 80];
  const base = columns(row, 10), now = columns(slow, 20);
  assert.equal(base.done, 5);
  assert.deepEqual(regressions('webkit', 'Inkproof', now, { done: base.done, load: base.load }), []);
  assert.equal(regressions('webkit', 'Inkproof', columns(slow, 10), { done: base.done }).length, 1);
});

test('the calibration workload returns its time', async () => {
  const [ms] = eval(calibration);
  assert.ok(ms > 0);
});
