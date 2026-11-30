// Copyright (c) 2026 Paul Butcher. All rights reserved.
// Released under Apache 2.0 license as described in the file LICENSE.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columns, regressions } from './benchgate.mjs';

const row = ['Inkproof', 100, 50, [10, 20, 30, 40], [5, 3], [1, 2, 3, 4], null, { gzipKB: 40, wasmMB: 2, frameMs: { p50: 8, p95: 9 } }];

test('columns sums the split columns and leaves unmeasured ones null', () => {
  const c = columns(row);
  assert.equal(c.load, 100);
  assert.equal(c.move, 10);
  assert.equal(c.toggle, null);
  assert.equal(c.heapPeakMB, 5);
});

test('a column fails only beyond 10% worse, and names page, browser, column and both values', () => {
  const m = columns(row);
  assert.deepEqual(regressions('webkit', 'Inkproof', m, { done: 46 }), []);
  const bad = regressions('webkit', 'Inkproof', m, { done: 40, load: 100 });
  assert.equal(bad.length, 1);
  assert.match(bad[0], /Inkproof in webkit: done is 50\.00, baseline 40/);
});

test('a gated column that was not measured fails, an ungated one is ignored', () => {
  assert.equal(regressions('safari', 'Inkproof', columns(row), { toggle: 10 }).length, 1);
  assert.deepEqual(regressions('safari', 'Inkproof', columns(row), {}), []);
});
