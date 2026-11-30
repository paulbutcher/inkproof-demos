// Copyright (c) 2026 Paul Butcher. All rights reserved.
// Released under Apache 2.0 license as described in the file LICENSE.
// The regression gate: Inkproof's measured columns against the committed baseline for the same browser.
export const threshold = 0.10;

// Each column is one number: the sum of its components for the columns that split into js, rend, paint and sys.
export function columns(row) {
  const sum = a => a == null ? null : Array.isArray(a) ? a.reduce((t, v) => t + v, 0) : a;
  const [, size, done, load, heap, move, toggle, extra] = row;
  return {
    size, gzipKB: extra.gzipKB, done, load: sum(load), heapPeakMB: heap?.[0] ?? null, heapFinalMB: heap?.[1] ?? null,
    wasmMB: extra.wasmMB, move: sum(move), p50: extra.frameMs.p50, p95: extra.frameMs.p95, toggle: sum(toggle),
  };
}

// Failure messages for each baseline column the measurement is more than `threshold` worse than. Columns the baseline
// does not name are not gated, and a gated column that was not measured fails.
export function regressions(browser, page, measured, baseline) {
  const out = [];
  for (const [col, base] of Object.entries(baseline ?? {})) {
    const got = measured[col];
    if (got == null) out.push(`${page} in ${browser}: ${col} was not measured, baseline ${base}`);
    else if (got > base * (1 + threshold))
      out.push(`${page} in ${browser}: ${col} is ${got.toFixed(2)}, baseline ${base} (${((got / base - 1) * 100).toFixed(1)}% worse, limit ${threshold * 100}%)`);
  }
  return out;
}
