// Copyright (c) 2026 Paul Butcher. All rights reserved.
// Released under Apache 2.0 license as described in the file LICENSE.
// Measures the benchmark page beside uPlot's, as uPlot's README does, in each browser GUILD_BROWSERS names
// (chromium, webkit, safari; chromium alone when it is unset). Writes bench-results/results.json and table.md.
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { execSync, spawn } from 'node:child_process';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { calibration, columns, regressions } from './benchgate.mjs';
import { setTimeout as sleep } from 'node:timers/promises';

const root = new URL('./dist/', import.meta.url).pathname;
const prefix = '/inkproof-demos/';
const runs = Number(process.env.BENCH_RUNS ?? 5);
const browsers = (process.env.GUILD_BROWSERS ?? 'chromium').split(/[\s,]+/).filter(Boolean);
const mac = process.platform === 'darwin';
const dpr = Number(process.env.BENCH_DPR ?? (mac ? 2 : 1));
const viewport = { width: 1920, height: 1000 };
const moveSeconds = Number(process.env.BENCH_MOVE_SECONDS ?? 10);
const uplotLegend = i => `document.querySelectorAll('.u-series')[${i + 1}].querySelector('th')`;
const inkproofLegend = i => `document.querySelector('inkproof-chart').shadowRoot.querySelector('button[data-series="${i}"]')`;
const pair = (uplot, inkproof) => [
  { name: 'uPlot v1.6.32', path: uplot, legend: uplotLegend },
  { name: 'Inkproof', path: inkproof, legend: inkproofLegend },
];
// `y` is where the pointer moves, inside the first chart; `redraws` is how many setData redraws a page times.
const benches = [
  { title: 'Server events, 55,550 points x 3 series', pages: pair('bench/uplot.html', 'bench/'), y: 350, redraws: 0 },
  { title: '10M points: 2,000,000 x 1 series and 40,000 x 50 series', pages: pair('bench/10m/uplot.html', 'bench/10m/'), y: 200, redraws: 2 },
  { title: '600 series x 8,000 points', pages: pair('bench/600-series/uplot.html', 'bench/600-series/'), y: 400, redraws: 0 },
];

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  if (!url.startsWith(prefix)) { res.writeHead(404).end(); return; }
  let path = normalize(join(root, url.slice(prefix.length)));
  if (!path.startsWith(root)) { res.writeHead(404).end(); return; }
  if (url.endsWith('/')) path = join(path, 'index.html');
  let body;
  try { body = await readFile(path); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}${prefix}`;

const median = xs => { const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const medianOf = vs => vs.some(v => v == null) ? null : Array.isArray(vs[0]) ? vs[0].map((_, i) => medianOf(vs.map(v => v[i]))) : median(vs);
const quantile = (xs, q) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

// The DevTools summary: self time on the renderer's main thread, by what the work is. V8 emits no events for WebAssembly or
// promise jobs, so the time of a task outside every event is script's.
const scripting = /^(EvaluateScript|v8\.compile|v8\.run|v8\.callFunction|FunctionCall|EventDispatch|TimerFire|FireAnimationFrame|FireIdleCallback|RunMicrotasks|V8\.|MinorGC|MajorGC|BlinkGC|ThreadState::|WebAssembly|wasm\.)/;
const rendering = /^(UpdateLayoutTree|RecalculateStyles|Layout|PrePaint|Layerize|UpdateLayer|HitTest|IntersectionObserver|ScheduleStyleRecalculation|InvalidateLayout)/;
const painting = /^(Paint|CompositeLayers|Commit|RasterTask|ImageDecodeTask|UpdateLayerTree|Decode)/;
function breakdown(trace) {
  const events = trace.traceEvents;
  const mains = events.filter(e => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain');
  const spans = e => e.ph === 'X' && e.dur != null;
  let best = null;
  for (const m of mains) {
    const mine = events.filter(e => e.pid === m.pid && e.tid === m.tid && spans(e));
    const busy = mine.filter(e => e.name === 'RunTask').reduce((t, e) => t + e.dur, 0);
    if (!best || busy > best.busy) best = { mine, busy };
  }
  const out = { js: 0, rend: 0, paint: 0, sys: 0 };
  if (!best) return [0, 0, 0, 0];
  const evs = best.mine.slice().sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  const stack = [];
  for (const e of evs) {
    while (stack.length && stack.at(-1).ts + stack.at(-1).dur <= e.ts) flush(stack.pop());
    if (stack.length) stack.at(-1).self -= e.dur;
    e.self = e.dur;
    stack.push(e);
  }
  while (stack.length) flush(stack.pop());
  function flush(e) {
    const k = scripting.test(e.name) || e.name === 'RunTask' ? 'js' : rendering.test(e.name) ? 'rend' : painting.test(e.name) ? 'paint' : 'sys';
    out[k] += e.self / 1000;
  }
  return [out.js, out.rend, out.paint, out.sys].map(Math.round);
}

const initScript = () => {
  const mems = new Set();
  const Memory = WebAssembly.Memory;
  WebAssembly.Memory = function (...a) { const m = new Memory(...a); mems.add(m); return m; };
  WebAssembly.Memory.prototype = Memory.prototype;
  const scan = instance => { for (const v of Object.values(instance.exports)) if (v instanceof Memory) mems.add(v); return instance; };
  const Instance = WebAssembly.Instance;
  WebAssembly.Instance = function (...a) { return scan(new Instance(...a)); };
  WebAssembly.Instance.prototype = Instance.prototype;
  for (const k of ['instantiate', 'instantiateStreaming']) {
    const orig = WebAssembly[k];
    WebAssembly[k] = async function (...a) { const r = await orig.apply(this, a); scan(r.instance ?? r); return r; };
  }
  const show = v => { try { return JSON.stringify(v, Object.getOwnPropertyNames(Object(v))); } catch { return String(v); } };
  addEventListener('unhandledrejection', e => console.error(`unhandled rejection: ${show(e.reason)}`));
  addEventListener('error', e => console.error(`error: ${show(e.error)}`));
  window.wasmBytes = () => [...mems].reduce((t, m) => t + m.buffer.byteLength, 0);
};

// One driver per way of driving a browser: evaluate an expression, move and click the pointer.
async function playwrightDriver(kind) {
  const launcher = kind === 'webkit' ? webkit : chromium;
  const args = kind === 'webkit' ? [] : mac
    ? ['--use-angle=metal', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const browser = await launcher.launch({ channel: kind === 'chromium' && mac ? 'chromium' : undefined, args });
  let context, page, cdp;
  return {
    cdp: kind === 'chromium',
    version: browser.version(),
    async fresh() {
      await context?.close();
      context = await browser.newContext({ viewport, deviceScaleFactor: dpr });
      page = await context.newPage();
    page.on('console', m => { if (m.type() === 'error') console.error(`${kind}: ${m.text()}`); });
    page.on('crash', () => console.error(`${kind}: page crashed`));
    page.on('pageerror', e => console.error(`${kind}: page error: ${e.message}`));
      await page.addInitScript(initScript);
      if (kind === 'chromium') {
        cdp = await context.newCDPSession(page);
        await cdp.send('Performance.enable');
      }
    },
    goto: url => page.goto(url),
    evaluate: expr => page.evaluate(expr),
    move: (x, y) => page.mouse.move(x, y),
    click: async (x, y) => { await page.mouse.click(x, y); },
    startTrace: () => browser.startTracing(page, { categories: ['devtools.timeline', 'v8', 'disabled-by-default-devtools.timeline', 'blink'] }),
    stopTrace: async () => JSON.parse((await browser.stopTracing()).toString()),
    heap: async () => (await cdp.send('Runtime.getHeapUsage')).usedSize,
    gc: () => cdp.send('HeapProfiler.collectGarbage'),
    close: async () => { await context?.close(); await browser.close(); },
  };
}

// safaridriver speaks the W3C WebDriver protocol; Safari has no trace or heap to read.
async function safariDriver() {
  const port = 4445;
  const child = spawn('safaridriver', ['-p', String(port)], { stdio: 'ignore' });
  const call = async (method, path, body) => {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const j = await r.json();
    if (j.value?.error) throw new Error(`${path}: ${j.value.error}: ${j.value.message}`);
    return j.value;
  };
  for (let i = 0; ; i++) {
    try { await fetch(`http://127.0.0.1:${port}/status`); break; } catch { if (i > 50) throw new Error('safaridriver did not start'); await sleep(100); }
  }
  const session = (await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }));
  const s = `/session/${session.sessionId}`;
  await call('POST', `${s}/window/rect`, { x: 0, y: 0, width: viewport.width, height: viewport.height + 200 });
  const pointer = actions => call('POST', `${s}/actions`, { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions }] });
  const at = (x, y) => ({ type: 'pointerMove', duration: 0, origin: 'viewport', x: Math.round(x), y: Math.round(y) });
  return {
    cdp: false,
    version: session.capabilities?.browserVersion ?? '',
    fresh: async () => { await call('POST', `${s}/url`, { url: 'about:blank' }); },
    goto: async url => { await call('POST', `${s}/url`, { url }); },
    evaluate: expr => call('POST', `${s}/execute/sync`, { script: `return (${expr});`, args: [] }),
    move: (x, y) => pointer([at(x, y)]),
    click: (x, y) => pointer([at(x, y), { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }]),
    close: async () => { await call('DELETE', s).catch(() => {}); child.kill(); },
  };
}

const waitFor = async (d, expr, ms = 120000) => {
  for (const t = Date.now(); Date.now() - t < ms; await sleep(20)) if (await d.evaluate(expr)) return;
  throw new Error(`timed out waiting for ${expr}`);
};

const centre = async (d, expr) => JSON.parse(await d.evaluate(`(() => { const e = (${expr}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]); })()`));

async function sizes(d) {
  const urls = JSON.parse(await d.evaluate(`JSON.stringify(performance.getEntriesByType('resource').map(e => e.name).filter(n => /\\.(js|wasm)$/.test(new URL(n).pathname)))`));
  let bytes = 0, gz = 0;
  for (const u of [...new Set(urls)]) {
    const body = Buffer.from(await (await fetch(u)).arrayBuffer());
    bytes += body.length;
    gz += gzipSync(body, { level: 9 }).length;
  }
  return [bytes / 1000, gz / 1000];
}

async function once(d, page, bench) {
  const url = base + page.path;
  const poll = { peak: 0, on: d.cdp };
  await d.fresh();
  if (d.cdp) await d.startTrace();
  const heapLoop = (async () => { while (poll.on) { poll.peak = Math.max(poll.peak, await d.heap().catch(() => 0)); await sleep(10); } })();
  await d.goto(url);
  await waitFor(d, 'window.benchDone !== undefined');
  if (bench.redraws) await waitFor(d, `(window.benchRedraw ?? []).length >= ${bench.redraws}`);
  await sleep(300);
  poll.on = false;
  await heapLoop;
  const row = { done: await d.evaluate('window.benchDone'), prep: await d.evaluate('window.benchPrep ?? null'), redraw: bench.redraws ? await d.evaluate('window.benchRedraw') : null, load: null, heap: null, wasm: null };
  if (d.cdp) {
    row.load = breakdown(await d.stopTrace());
    await d.gc();
    row.heap = [poll.peak / 1e6, (await d.heap()) / 1e6];
    row.wasm = (await d.evaluate('window.wasmBytes ? window.wasmBytes() : 0')) / 1e6;
  }
  [row.size, row.gzip] = await sizes(d);

  await d.evaluate(`(() => { window.frames = []; let last = performance.now(); const f = t => { window.frames.push(t - last); last = t; window.rafId = requestAnimationFrame(f); }; window.rafId = requestAnimationFrame(f); })()`);
  if (d.cdp) await d.startTrace();
  const t0 = Date.now();
  for (let i = 0; Date.now() - t0 < moveSeconds * 1000; i++) {
    const phase = (i % 200) / 100;
    await d.move(60 + 1800 * (phase < 1 ? phase : 2 - phase), bench.y);
    await sleep(Math.max(0, t0 + (i + 1) * 10 - Date.now()));
  }
  row.move = d.cdp ? breakdown(await d.stopTrace()) : null;
  const frames = JSON.parse(await d.evaluate('JSON.stringify(window.frames)'));
  row.p50 = median(frames);
  row.p95 = quantile(frames, 0.95);

  if (d.cdp) await d.startTrace();
  const [x, y] = await centre(d, page.legend(0));
  for (let i = 0; i < 6; i++) { await d.click(x, y); await sleep(250); }
  row.toggle = d.cdp ? breakdown(await d.stopTrace()) : null;
  return row;
}

const machine = () => {
  const sh = c => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  return { model: sh('sysctl -n hw.model') ?? process.platform, cpu: sh('sysctl -n machdep.cpu.brand_string'),
           os: sh('sw_vers -productVersion') ?? sh('uname -sr'), devicePixelRatio: dpr, runs };
};

const results = {};
const calibrationMs = {};
let failed = false;
for (const kind of browsers) {
  let d;
  try { d = await (kind === 'safari' ? safariDriver() : playwrightDriver(kind)); } catch (e) { console.error(`${kind}: ${e.message}`); failed = true; continue; }
  const done = [];
  try {
  await d.fresh();
  const calibrations = [];
  for (let i = 0; i < 5; i++) calibrations.push((await d.evaluate(calibration))[0]);
  calibrationMs[kind] = median(calibrations);
  for (const bench of benches.filter(b => b.title.includes(process.env.BENCH_ONLY ?? ''))) {
    const rows = [];
    for (const page of bench.pages) {
      const samples = [];
      for (let i = 0; i < runs; i++) {
        console.error(`${kind}: ${bench.title}: ${page.name}, run ${i + 1}`);
        samples.push(await once(d, page, bench));
      }
      const col = k => medianOf(samples.map(s => s[k]));
      rows.push([page.name, col('size'), col('done'), col('load'), col('heap'), col('move'), col('toggle'),
                 { gzipKB: col('gzip'), wasmMB: col('wasm'), prep: col('prep'), redraw: col('redraw'), frameMs: { p50: col('p50'), p95: col('p95') } }]);
    }
    done.push({ title: bench.title, redraws: bench.redraws, rows });
  }
  results[kind] = { version: d.version, benches: done };
  } catch (e) { console.error(`${kind} failed: ${e.message}`); failed = true; }
  await d.close().catch(() => {});
}
server.close();

const f = (v, w = 0) => v == null ? '---' : (+v.toFixed(w)).toString();
const nums = (a, w) => a == null ? '---' : a.map(v => f(v, w)).join(' ');
let table = '';
for (const [kind, { version, benches: done }] of Object.entries(results)) {
  table += `\n${kind} ${version}\n`;
  for (const { title, redraws, rows } of done) {
    const redrawHead = redraws ? ' setData redraws ms |' : '';
    table += `\n${title}\n\n| lib | size KB (gzip) | prep ms | done ms |${redrawHead} js,rend,paint,sys | heap peak,final MB (wasm) | mousemove ${moveSeconds}s js,rend,paint,sys (p50,p95 ms) | toggle 6x js,rend,paint,sys |\n| --- | --- | --- | --- |${redraws ? ' --- |' : ''} --- | --- | --- | --- |\n`;
    for (const [name, size, done, load, heap, move, toggle, extra] of rows)
      table += `| ${name} | ${f(size, 1)} (${f(extra.gzipKB, 1)}) | ${f(extra.prep)} | ${f(done)} |${redraws ? ` ${nums(extra.redraw)} |` : ''} ${nums(load)} | ${nums(heap)} (${f(extra.wasmMB, 1)}) | ${nums(move)} (${f(extra.frameMs.p50, 1)}, ${f(extra.frameMs.p95, 1)}) | ${nums(toggle)} |\n`;
  }
}
await mkdir(new URL('./bench-results/', import.meta.url), { recursive: true });
const json = JSON.stringify({ machine: machine(), browsers: results }, null, '\t');
await writeFile(new URL('./bench-results/results.json', import.meta.url), json);
await writeFile(new URL('./bench-results/table.md', import.meta.url), table);
console.log(`Results JSON: ${JSON.stringify(JSON.parse(json))}`);
const baseline = JSON.parse(await readFile(new URL('./bench-baseline.json', import.meta.url), 'utf8'));
const gated = {};
for (const [kind, { benches: done }] of Object.entries(results)) {
  gated[kind] = {};
  for (const { title, rows } of done) {
    const row = rows.find(r => r[0] === 'Inkproof');
    gated[kind][title] = { Inkproof: columns(row, calibrationMs[kind]) };
    if (!mac) continue;
    const bad = regressions(kind, `${title}, Inkproof`, gated[kind][title].Inkproof, baseline[kind]?.[title]?.Inkproof);
    for (const m of bad) console.error(`regression: ${m}`);
    if (bad.length) failed = true;
  }
  if (mac && !baseline[kind]) console.error(`${kind}: no baseline committed, nothing gated`);
}
console.log(`Calibration ms: ${JSON.stringify(calibrationMs)}`);
console.log(`Gate columns, for a baseline: ${JSON.stringify(gated)}`);
console.log(`Median of ${runs} runs, device pixel ratio ${dpr}, ${JSON.stringify(machine())}\n${table}`);
if (failed) process.exitCode = 1;
