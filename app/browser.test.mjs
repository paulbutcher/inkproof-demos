// Copyright (c) 2026 Paul Butcher. All rights reserved.
// Released under Apache 2.0 license as described in the file LICENSE.
// Browser tests: the built site, served under /inkproof-demos/ as GitHub Pages serves it.
import { describe, it, before, after } from 'node:test';
import { availableParallelism } from 'node:os';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = new URL('./dist/', import.meta.url).pathname;
const prefix = '/inkproof-demos/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' };

// Each test opens its own pages, so they run side by side; the tests are registered together at the end.
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

let server, browser, base;

before(async () => {
  server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x').pathname;
    if (!url.startsWith(prefix)) { res.writeHead(404).end(); return; }
    let path = normalize(join(root, url.slice(prefix.length)));
    if (!path.startsWith(root)) { res.writeHead(404).end(); return; }
    if (url.endsWith('/')) path = join(path, 'index.html');
    try {
      res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(await readFile(path));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}${prefix}`;
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
});

after(async () => {
  await browser?.close();
  server?.close();
});

const open = async (path, seed = '1') => {
  const page = await browser.newPage();
  const problems = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
  page.on('pageerror', e => problems.push(e.message));
  page.on('requestfailed', r => problems.push(`request failed: ${r.url()}`));
  page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript(() => {
    window.draws = [];
    addEventListener('inkproof-draw', e => window.draws.push(e.detail));
    window.views = [];
    addEventListener('inkproof-view', e => window.views.push(e.detail));
    window.uploads = [];
    const bufferData = WebGL2RenderingContext.prototype.bufferData;
    WebGL2RenderingContext.prototype.bufferData = function (target, data, usage) {
      window.uploads.push({ frame: window.draws.length, size: data.byteLength, data: Array.from(new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4)).join(',') });
      return bufferData.call(this, target, data, usage);
    };
  });
  await page.goto(base + path + (path.includes('?') || seed === null ? '' : `?seed=${seed}`));
  return { page, problems };
};

const colours = (page, index = 0) => page.evaluate(index => {
  const canvas = document.querySelectorAll('inkproof-chart')[index].shadowRoot.querySelector('canvas');
  const { width, height } = canvas;
  const d = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const count = { red: 0, green: 0, blue: 0 };
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    if ((r > 200 && g < 60 && b < 60) || (r > 200 && g < 200 && Math.abs(g - b) < 20 && g < r - 40)) count.red++;
    if (r < 60 && g > 100 && g < 160 && b < 60) count.green++;
    if ((r < 60 && g < 60 && b > 200) || (b > 200 && r < 200 && Math.abs(r - g) < 20 && r < b - 40)) count.blue++;
  }
  return count;
}, index);

test('every demo the index lists opens from its relative link without console errors', async () => {
  const { page, problems } = await open('');
  const links = await page.$$eval('a[href^="./"]', as => as.map(a => a.getAttribute('href')));
  assert.ok(links.length > 0);
  assert.deepEqual(problems, []);
  for (const link of links) {
    const demo = await open(link);
    await demo.page.waitForFunction(() => window.draws.length >= 1 || window.benchDone !== undefined, null, { timeout: 300000 });
    assert.deepEqual(demo.problems, [], link);
    await demo.page.close();
  }
  await page.close();
});

test('area fill draws its three series', async () => {
  const { page } = await open('area-fill/');
  await page.waitForFunction(() => window.draws.length >= 1);
  const { red, green, blue } = await colours(page);
  assert.ok(red > 0 && green > 0 && blue > 0, `red ${red}, green ${green}, blue ${blue}`);
  await page.close();
});

test('area fill fills the window at a similar aspect ratio, and draws other data for another seed', async () => {
  const drawn = async (seed, viewport) => {
    const { page, problems } = await open('area-fill/', seed);
    if (viewport) await page.setViewportSize(viewport);
    await page.reload();
    await page.waitForFunction(() => window.draws.length >= 1);
    return { page, problems };
  };
  const a = await drawn('1', { width: 1400, height: 900 });
  const size = await a.page.evaluate(() => { const r = document.querySelector('inkproof-chart').getBoundingClientRect(); return [r.width, r.height]; });
  assert.equal(size[0], 1400);
  assert.ok(size[0] / size[1] > 2.5 && size[0] / size[1] < 4, `aspect ${size}`);
  const first = await a.page.evaluate(() => window.uploads.map(u => u.data).join(';'));
  const b = await drawn('2', null);
  const second = await b.page.evaluate(() => window.uploads.map(u => u.data).join(';'));
  assert.notEqual(first, second);
  await a.page.close();
  await b.page.close();
});

test('area fill makes its scene again at the new size when the window is resized, with the legend below the plot', async () => {
  const { page, problems } = await open('area-fill/', '1');
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.waitForFunction(() => window.draws.length >= 1);
  const before = await page.evaluate(() => window.draws.length);
  await page.setViewportSize({ width: 700, height: 800 });
  await page.waitForFunction(n => window.draws.length > n, before);
  const { chart, canvas, legend } = await page.evaluate(() => {
    const el = document.querySelector('inkproof-chart');
    const box = e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width }; };
    return { chart: box(el), canvas: box(el.shadowRoot.querySelector('canvas')), legend: box(el.shadowRoot.querySelector('.legend')) };
  });
  assert.ok(Math.abs(canvas.width - 700) <= 1, `canvas ${canvas.width}`);
  assert.ok(legend.top >= canvas.bottom - 1, `legend ${legend.top} canvas bottom ${canvas.bottom}`);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('area fill: the legend reads each series at the cursor and hides its series on a click', async () => {
  const { page, problems } = await open('area-fill/', '1');
  await page.waitForFunction(() => window.draws.length >= 1);
  const shadow = sel => page.evaluate(sel => [...document.querySelector('inkproof-chart').shadowRoot.querySelectorAll(sel)].map(e => e.textContent), sel);
  assert.equal((await shadow('.legend button')).length, 3);
  const last = await shadow('.legend button');
  assert.ok(last.every(r => r.includes('(last)')), last.join('|'));
  await pointerAt(page, 'chart', 'pointermove', 400, 150);
  await page.waitForFunction(() => !document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend button').textContent.includes('(last)'));
  const before = await page.evaluate(() => window.draws.length);
  await page.locator('inkproof-chart button[data-series="1"]').click();
  await page.waitForFunction(n => window.draws.length > n, before);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('area fill takes a malformed seed with a warning and draws', async () => {
  const { page, problems } = await open('area-fill/?seed=abc');
  await page.waitForFunction(() => window.draws.length >= 1);
  assert.ok(problems.some(p => p.includes('seed is not a natural number')), problems.join('|'));
  await page.close();
});

test('stacked series draws its areas and bars', async () => {
  const { page, problems } = await open('stacked/');
  await page.waitForFunction(() => window.draws.length >= 2);
  assert.deepEqual(problems, []);
  const { red, blue } = await colours(page);
  assert.ok(red > 0 && blue > 0, `red ${red}, blue ${blue}`);
  await page.close();
});

test('points draws its four charts', async () => {
  const { page } = await open('points/');
  await page.waitForFunction(() => window.draws.length >= 4);
  const { red, green, blue } = await colours(page);
  assert.ok(red > 0 && green > 0 && blue > 0, `red ${red}, green ${green}, blue ${blue}`);
  await page.close();
});

test('the gallery B pages draw their charts', async () => {
  for (const [path, charts] of [['scatter/', 2], ['sparklines/', 20], ['sparklines-bars/', 2], ['multi-bars/', 4], ['grouped-bars/', 10], ['bench-results/', 8], ['latency-heatmap/', 4], ['heatmap-cells/', 1]]) {
    const { page, problems } = await open(path);
    await page.waitForFunction(n => window.draws.length >= n, charts);
    assert.deepEqual(problems, [], path);
    await page.close();
  }
});

test('the million-point page shows the spikes naive decimation loses', async () => {
  const { page, problems } = await open('million/');
  await page.waitForFunction(() => window.draws.length >= 1);
  assert.deepEqual(problems, []);
  const lost = await page.evaluate(() => {
    const canvas = document.querySelector('inkproof-chart').shadowRoot.querySelector('canvas');
    const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const half = (canvas.height / 2) | 0;
    const dark = (from, to) => {
      let n = 0;
      for (let i = from * canvas.width * 4; i < to * canvas.width * 4; i += 4) if (d[i] < 80 && d[i + 1] < 80 && d[i + 2] < 80) n++;
      return n;
    };
    return { naive: dark(0, half), inkproof: dark(half, canvas.height) };
  });
  assert.ok(lost.naive > 0 && lost.inkproof > lost.naive, JSON.stringify(lost));
  await page.close();
});

test('million: the legend gives the highest and lowest sample at the cursor', async () => {
  const { page, problems } = await open('million/');
  await page.waitForFunction(() => window.draws.length >= 1);
  const legend = () => page.evaluate(() => document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend').textContent);
  const box = await page.locator('inkproof-chart').boundingBox();
  await page.mouse.move(box.x + 600, box.y + 550);
  await page.waitForFunction(() => /Highest/.test(document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend').textContent));
  assert.match(await legend(), /Lowest/);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('server events draws its three series as envelopes', async () => {
  const { page, problems } = await open('server-events/');
  await page.waitForFunction(() => window.draws.length >= 1);
  assert.deepEqual(problems, []);
  const { red, green, blue } = await colours(page);
  assert.ok(red > 0 && green > 0 && blue > 0, `red ${red}, green ${green}, blue ${blue}`);
  await page.close();
});

test('server events: the legend gives each series in its unit', async () => {
  const { page, problems } = await open('server-events/');
  await page.waitForFunction(() => window.draws.length >= 1);
  const box = await page.locator('inkproof-chart').boundingBox();
  await page.mouse.move(box.x + 600, box.y + 300);
  await page.waitForFunction(() => /TCP Out/.test(document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend')?.textContent ?? ''));
  const text = await page.evaluate(() => document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend').textContent);
  assert.match(text, /CPU[^%]*%/);
  assert.match(text, /TCP Out[^M]*MB/);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('bench draws uPlot\'s server events data and reports when it is drawn', async () => {
  const { page, problems } = await open('bench/');
  await page.waitForFunction(() => window.benchDone !== undefined);
  const { red, green, blue } = await colours(page);
  assert.ok(red > 0 && green > 0 && blue > 0, `red ${red}, green ${green}, blue ${blue}`);
  assert.ok(await page.evaluate(() => window.benchDone) > 0);
  await page.locator('inkproof-chart').hover();
  await page.waitForFunction(() => /CPU: [0-9.]+%/.test(document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend')?.textContent ?? ''));
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('bench: the uPlot reference page runs beside it', async () => {
  const { page, problems } = await open('bench/uplot.html');
  await page.waitForFunction(() => window.benchDone !== undefined);
  assert.equal(await page.locator('.u-series').count(), 4);
  assert.deepEqual(problems, []);
  await page.close();
});

test('axis control draws its red series and axis', async () => {
  const { page, problems } = await open('axis-control/');
  await page.waitForFunction(() => window.draws.length >= 1);
  assert.deepEqual(problems, []);
  const { red } = await colours(page);
  assert.ok(red > 0, `red ${red}`);
  await page.close();
});

test('axis control: the legend follows the cursor over half a million points', async () => {
  const { page, problems } = await open('axis-control/');
  await page.waitForFunction(() => window.draws.length >= 1);
  const text = () => page.evaluate(() => document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend button').textContent);
  assert.ok((await text()).includes('(last)'), await text());
  await pointerAt(page, 'chart', 'pointermove', 400, 150);
  await page.waitForFunction(() => !document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend button').textContent.includes('(last)'));
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('the time series pages draw every chart in their series colours', async () => {
  for (const [path, charts, wanted] of [['missing-data/', 2, ['red', 'blue']], ['log-scales/', 2, []], ['high-low-bands/', 4, ['red', 'blue', 'green']], ['path-gap-clip/', 2, ['green']], ['line-paths/', 4, []]]) {
    const { page, problems } = await open(path);
    await page.waitForFunction(n => window.draws.length >= n, charts);
    assert.deepEqual(problems, [], path);
    const found = await colours(page);
    for (const colour of wanted) assert.ok(found[colour] > 0, `${path} ${colour}: ${JSON.stringify(found)}`);
    await page.close();
  }
});

test('the pages with a dark theme draw the plot in its background and the axes in its colours', async () => {
  for (const path of ['line-paths/', 'path-gap-clip/']) {
    const { page, problems } = await open(path);
    await page.waitForFunction(() => window.draws.length >= 1);
    const found = await page.evaluate(() => [...document.querySelectorAll('inkproof-chart')].map(chart => {
      const c = chart.shadowRoot.querySelector('canvas');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const ratio = c.width / c.clientWidth;
      const margin = Math.floor(55 * ratio);
      let text = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < margin; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) text++;
      }
      return { theme: chart.getAttribute('data-theme'), corner: [...d.slice(8 * c.width * 4 + 8, 8 * c.width * 4 + 12)], text };
    }));
    for (const f of found) {
      assert.equal(f.theme, 'dark', path);
      assert.deepEqual(f.corner.slice(0, 3), [18, 18, 18], path);
      assert.ok(f.text > 0, `${path} the labels are light on the dark plot: ${JSON.stringify(f)}`);
    }
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), [], path);
    await page.close();
  }
});

// Every page whose charts draw axes, so that each carries the theme to its plot and axes alike.
const themed = ['annotations/', 'arcsinh-scales/', 'area-fill/', 'axis-control/', 'box-whisker/', 'candlestick/', 'months/', 'timezones-dst/', 'cursor-bind/', 'custom-scales/',
  'gradients/', 'grouped-bars/', 'heatmap-cells/', 'high-low-bands/', 'latency-heatmap/', 'log-scales/', 'log-scales2/', 'million/', 'missing-data/', 'multi-bars/', 'points/',
  'scatter/', 'server-events/', 'stacked/', 'sync-cursor/', 'timeline-discrete/', 'tooltip-legend/', 'zoom-fetch/', 'zoom-ranger/', 'zoom-ranger-xy/', 'zoom-reset-range/', 'zoom-touch/', 'zoom-variations/', 'zoom-wheel/'];

for (const path of themed) {
  test(`${path.slice(0, -1)}: the dark theme fills each plot and draws its axes' labels light`, async () => {
    const { page, problems } = await open(path);
    await page.waitForFunction(() => window.draws.length >= 1);
    const before = await page.evaluate(() => window.draws.length);
    await page.evaluate(() => document.querySelectorAll('inkproof-chart').forEach(e => e.setAttribute('theme', 'dark')));
    await page.waitForFunction(n => window.draws.length > n, before);
    await page.waitForTimeout(500);
    const found = await page.evaluate(() => [...document.querySelectorAll('inkproof-chart')].map(chart => {
      const c = chart.shadowRoot.querySelector('canvas');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const px = (x, y) => [...d.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 3)];
      let light = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] > 180 && d[i + 2] > 180) light++;
      return { corner: px(2, 2), light };
    }));
    for (const f of found) {
      assert.deepEqual(f.corner, [18, 18, 18], path);
      assert.ok(f.light > 20, `${path} has light labels on the dark plot: ${JSON.stringify(f)}`);
    }
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), [], path);
    await page.close();
  });
}

// What the pointer at `(x, y)` over the chart `index` of the page makes the chart show: the highlighted region's size and the tooltip's text.
const hover = async (page, index, x, y) => {
  await page.evaluate(([index, x, y]) => {
    const el = document.querySelectorAll('inkproof-chart')[index];
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, clientX: r.left + x, clientY: r.top + y }));
  }, [index, x, y]);
  await page.waitForTimeout(150);
  return page.evaluate(index => {
    const root = document.querySelectorAll('inkproof-chart')[index].shadowRoot;
    const h = root.querySelector('.highlight');
    const t = root.querySelector('.tip');
    return { shown: getComputedStyle(h).display !== 'none', width: parseFloat(h.style.width), height: parseFloat(h.style.height), tip: getComputedStyle(t).display === 'none' ? '' : t.textContent };
  }, index);
};

for (const [path, index, where, wanted] of [
  ['box-whisker/', 0, size => [60 + (size.width - 70) * 3.5 / 30, 200], [/^[\w.-]+\nMax: /, /Median: /, /Min: /]],
  ['candlestick/', 0, size => [60 + (size.width - 120) * 0.37, 300], [/^\d{4}-\d\d-\d\d\nOpen: /, /Volume: /]],
  ['grouped-bars/', 0, size => [60 + (size.width - 70) / 8, size.height - 45], [/^Group A\n.*: 3$/]],
  ['annotations/', 0, size => [60 + (size.width - 80) * 3 / 29 + 20, size.height - 50], [/^Earthquake 01!$/]],
]) {
  test(`${path.slice(0, -1)}: the pointer highlights the region under it and its tooltip describes it`, async () => {
    const { page, problems } = await open(path);
    await page.waitForFunction(() => window.draws.length >= 1);
    const size = await page.evaluate(index => { const r = document.querySelectorAll('inkproof-chart')[index].getBoundingClientRect(); return { width: r.width, height: r.height }; }, index);
    const [x, y] = where(size);
    const over = await hover(page, index, x, y);
    assert.ok(over.shown, `${path} highlights the region under the pointer`);
    assert.ok(over.width > 5 && over.height > 5, `${path} the highlight has a size: ${JSON.stringify(over)}`);
    for (const re of wanted) assert.match(over.tip, re, path);
    const off = await hover(page, index, 10, 10);
    assert.ok(!off.shown && off.tip === '', `${path} nothing is highlighted away from the plot: ${JSON.stringify(off)}`);
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), [], path);
    await page.close();
  });
}

test('timeline: the pointer over a state highlights it and the tooltip names the row and the state', async () => {
  const { page, problems } = await open('timeline-discrete/');
  await page.waitForFunction(() => window.draws.length >= 1);
  const size = await page.evaluate(() => { const r = document.querySelector('inkproof-chart').getBoundingClientRect(); return { width: r.width, height: r.height }; });
  let found;
  for (let x = 100; x < size.width - 30 && !found; x += 40) {
    const over = await hover(page, 0, x, 20 + (size.height - 60) / 6);
    if (over.shown) found = over;
  }
  assert.ok(found, 'some state of the first row is highlighted');
  assert.match(found.tip, /^.+: .+/, found.tip);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('the log scale pages put each chart title inside the chart, above the plot', async () => {
  const { page, problems } = await open('log-scales/');
  await page.waitForFunction(() => window.draws.length >= 2);
  assert.deepEqual(problems, []);
  const found = await page.evaluate(() => [...document.querySelectorAll('inkproof-chart')].map(chart => {
    const title = chart.shadowRoot.querySelector('[part=title]').getBoundingClientRect();
    const plot = chart.shadowRoot.querySelector('canvas').getBoundingClientRect();
    const box = chart.getBoundingClientRect();
    return { text: chart.shadowRoot.querySelector('[part=title]').textContent, top: title.top - box.top, bottom: title.bottom, plotTop: plot.top, inside: title.bottom <= box.bottom };
  }));
  assert.deepEqual(found.map(f => f.text), ['Log Y Scale', 'Linear Y Scale']);
  for (const f of found) assert.ok(f.top >= 0 && f.bottom <= f.plotTop + 1 && f.inside, JSON.stringify(f));
  await page.close();
});

test('the gradient page colours each stroke along its gradient', async () => {
  const { page, problems } = await open('gradients/');
  await page.waitForFunction(() => window.draws.length >= 5);
  assert.deepEqual(problems, []);
  const horizontal = await colours(page, 0);
  assert.ok(horizontal.blue > 0, JSON.stringify(horizontal));
  const overUnder = await colours(page, 1);
  assert.ok(overUnder.red > 0, JSON.stringify(overUnder));
  const banded = await colours(page, 2);
  assert.ok(banded.red > 0 && banded.green > 0, JSON.stringify(banded));
  await page.close();
});

test('the banded chart reads data values on its symmetric log axis', async () => {
  const { page, problems } = await open('gradients/');
  await page.waitForFunction(() => window.draws.length >= 5);
  await page.locator('inkproof-chart').nth(2).scrollIntoViewIfNeeded();
  const box = await page.locator('inkproof-chart').nth(2).boundingBox();
  // The plot lies 60 pixels from the left of the 800 pixel chart and spans x from 20 to 60: x = 50 is three quarters across.
  await page.mouse.move(box.x + 60 + 540, box.y + 100);
  await page.waitForFunction(() => /Over\/Under/.test(document.querySelectorAll('inkproof-chart')[2].shadowRoot.querySelector('.legend')?.textContent ?? ''));
  const text = await page.evaluate(() => document.querySelectorAll('inkproof-chart')[2].shadowRoot.querySelector('.legend').textContent);
  assert.match(text, /-30(?!\d)/);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('the arcsinh scale page draws again when the threshold slider moves, and says what the threshold is', async () => {
  const { page, problems } = await open('arcsinh-scales/');
  await page.waitForFunction(() => window.draws.length >= 1);
  const before = await page.evaluate(() => window.draws.length);
  await page.evaluate(() => {
    const input = document.querySelector('#linthresh');
    input.value = '2';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForFunction(n => window.draws.length > n, before);
  assert.equal(await page.evaluate(() => document.querySelector('#thresh-label').textContent), 'Linear threshold: 100');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

const lastView = page => page.evaluate(() => window.views.at(-1));
const settled = async (page, count) => {
  await page.waitForFunction(n => window.views.length >= n, count);
  await page.waitForTimeout(100);
};

const openZoom = async (path, index = 0) => {
  const { page, problems } = await open(path);
  await page.waitForFunction(() => window.draws.length >= 1);
  const chart = page.locator('inkproof-chart').nth(index);
  await chart.scrollIntoViewIfNeeded();
  const box = await chart.boundingBox();
  // The plot lies 60 pixels from the left and 20 from the top of the 600 by 400 chart.
  return { page, problems, at: (x, y) => [box.x + 60 + x, box.y + 20 + y], chart };
};

const span = v => ({ x: v.xEnd - v.xStart, y: v.yEnd - v.yStart });

test('the wheel zooms about the pointer, and the key resets to the full range exactly', async () => {
  const { page, problems, at, chart } = await openZoom('zoom-wheel/');
  const [x, y] = at(100, 100);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -300);
  await settled(page, 1);
  const zoomed = await lastView(page);
  assert.ok(span(zoomed).x < 6, JSON.stringify(zoomed));
  await page.mouse.wheel(0, 300);
  await settled(page, 2);
  const out = await lastView(page);
  assert.ok(span(out).x > span(zoomed).x);
  await chart.focus();
  await page.keyboard.press('0');
  await settled(page, 3);
  const reset = await lastView(page);
  assert.deepEqual([reset.xStart, reset.xEnd], [1, 7]);
  assert.deepEqual(problems, []);
  await page.close();
});

test('the pointer is relative to the plot: its corner reports the view start, the axis labels report nothing', async () => {
  const { page, problems, at } = await openZoom('zoom-wheel/');
  await page.evaluate(() => addEventListener('inkproof-pointer', e => (window.pointers ??= []).push(e.detail)));
  const [cx, cy] = at(1, 1);
  await page.mouse.move(cx, cy);
  await page.waitForFunction(() => window.pointers?.length);
  const corner = await page.evaluate(() => window.pointers.at(-1));
  assert.ok(Math.abs(corner.x - 1) < 0.05 * 6, `the plot's left edge is the start of the range: ${JSON.stringify(corner)}`);
  const [lx, ly] = at(-30, 100);
  await page.mouse.move(lx, ly);
  await page.waitForTimeout(200);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.views.length), 0, 'a wheel over the axis labels starts no zoom');
  assert.deepEqual(problems, []);
  await page.close();
});

test('a drag pans and a shift-drag zooms to the box', async () => {
  const { page, problems, at } = await openZoom('zoom-wheel/');
  const [x, y] = at(200, 150);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -300);
  await settled(page, 1);
  const before = await lastView(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 4 });
  await page.mouse.up();
  await settled(page, 2);
  const panned = await lastView(page);
  assert.ok(panned.xStart < before.xStart && Math.abs(span(panned).x - span(before).x) < 1e-9, JSON.stringify([before, panned]));
  assert.ok(panned.yStart > before.yStart, JSON.stringify([before, panned]));
  const [x0, y0] = at(100, 100);
  const [x1, y1] = at(200, 160);
  await page.mouse.move(x0, y0);
  await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await settled(page, 3);
  const boxed = await lastView(page);
  assert.ok(span(boxed).x < span(panned).x && span(boxed).y < span(panned).y, JSON.stringify([panned, boxed]));
  assert.deepEqual(problems, []);
  await page.close();
});

test('a two-finger pinch zooms and one finger pans', async () => {
  const { page, at } = await openZoom('zoom-touch/');
  const touch = (type, id, [x, y]) => page.evaluate(([type, id, x, y]) => {
    document.querySelector('inkproof-chart').dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
  }, [type, id, x, y]);
  await touch('pointerdown', 11, at(200, 150));
  await touch('pointerdown', 12, at(300, 150));
  await touch('pointermove', 12, at(400, 150));
  await settled(page, 1);
  const zoomed = await lastView(page);
  assert.ok(span(zoomed).x < 6, JSON.stringify(zoomed));
  await touch('pointerup', 12, at(400, 150));
  await touch('pointermove', 11, at(250, 150));
  await settled(page, 2);
  const panned = await lastView(page);
  assert.ok(panned.xStart < zoomed.xStart && Math.abs(span(panned).x - span(zoomed).x) < 1e-9, JSON.stringify([zoomed, panned]));
  await page.close();
});

test('each zoom variation boxes on a plain drag the axes its attributes name, and not a drag under its minimum', async () => {
  const wanted = [['x', true, false], ['y', false, true], ['auto', true, false], ['xy', true, true]];
  for (const [index, [axes, changesX, changesY]] of wanted.entries()) {
    const { page, at } = await openZoom('zoom-variations/', index);
    const [x0, y0] = at(100, 100);
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x0 + 150, y0 + 120, { steps: 4 });
    await page.mouse.up();
    await settled(page, 1);
    const v = await lastView(page);
    // The data spans 29 in x and at least 20 in y; the box covers about a third of the plot.
    assert.equal(span(v).x < 15, changesX, `${axes} x ${JSON.stringify(v)}`);
    assert.equal(span(v).y < 10, changesY, `${axes} y ${JSON.stringify(v)}`);
    await page.close();
  }
  const { page, at } = await openZoom('zoom-variations/', 8);
  const [x0, y0] = at(100, 100);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + 6, y0 + 6, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.views.length), 0);
  await page.close();
});

test('adaptive plus omni zooms both axes for a small drag and one axis for a long thin one', async () => {
  for (const [dx, dy, both] of [[30, 30, true], [200, 20, false]]) {
    const { page, at } = await openZoom('zoom-variations/', 4);
    const [x0, y0] = at(100, 100);
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x0 + dx, y0 + dy, { steps: 4 });
    await page.mouse.up();
    await settled(page, 1);
    const v = await lastView(page);
    assert.equal(span(v).y < 10, both, `${dx}x${dy} ${JSON.stringify(v)}`);
    assert.ok(span(v).x < 15, `${dx}x${dy} ${JSON.stringify(v)}`);
    await page.close();
  }
});

test('the reset button returns a zoomed chart to its full range exactly', async () => {
  const { page, at } = await openZoom('zoom-reset-range/');
  const [x, y] = at(150, 100);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -400);
  await settled(page, 1);
  const zoomed = await lastView(page);
  assert.ok(span(zoomed).x < 6);
  await page.click('button[data-reset]');
  await settled(page, 2);
  const reset = await lastView(page);
  assert.deepEqual([reset.xStart, reset.xEnd], [1, 7]);
  await page.close();
});

test('zooming uploads no buffer an earlier frame uploaded', async () => {
  const { page, at } = await openZoom('zoom-wheel/');
  await page.waitForTimeout(300);
  const [x, y] = at(150, 100);
  await page.mouse.move(x, y);
  for (let i = 1; i <= 6; i++) {
    await page.mouse.wheel(0, -120);
    await settled(page, i);
  }
  const uploads = await page.evaluate(() => window.uploads);
  const first = uploads.filter(u => u.frame === 0);
  const largest = Math.max(...first.map(u => u.size));
  const lines = new Set(first.filter(u => u.size === largest).map(u => u.data));
  assert.ok(lines.size >= 2, 'the first frame uploads each line');
  assert.ok(uploads.some(u => u.frame > 0), 'later frames still upload the axes');
  assert.deepEqual(uploads.filter(u => u.frame > 0 && lines.has(u.data)), []);
  await page.close();
});

const pointerAt = (page, id, type, x, y) => page.evaluate(([id, type, x, y]) => {
  const el = document.getElementById(id);
  const rect = el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: type === 'pointermove' ? 0 : 1, clientX: rect.left + x, clientY: rect.top + y }));
}, [id, type, x, y]);

// The pixels of the column `x` pixels from the left of the chart's 2D layer, where the cursor is drawn.
const column = (page, id, x) => page.evaluate(([id, x]) => {
  const el = document.getElementById(id);
  const canvas = el.shadowRoot.querySelector('canvas');
  const scale = canvas.width / el.getBoundingClientRect().width;
  return [...canvas.getContext('2d').getImageData(Math.round(x * scale), 0, 1, canvas.height).data];
}, [id, x]);

// How many pixels differ between two columns.
const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++; return n; };

const pixels = (page, id) => page.evaluate(id => {
  const canvas = document.getElementById(id).shadowRoot.querySelector('canvas');
  return [...canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data];
}, id);

const watchViews = page => page.evaluate(() => {
  window.seen = {};
  addEventListener('inkproof-view', e => (window.seen[e.target.id] ??= []).push(e.detail));
});

test('sync cursor: the pointer on one chart draws the cursor on the others, and an unlinked chart stops following', async () => {
  const { page, problems } = await open('sync-cursor/');
  await page.waitForFunction(() => window.draws.length >= 3);
  await page.locator('#sync-0').scrollIntoViewIfNeeded();
  const ids = ['sync-0', 'sync-1', 'sync-2'];
  const quiet = [];
  for (const id of ids) quiet.push(await pixels(page, id));
  await pointerAt(page, 'sync-0', 'pointermove', 300, 100);
  await page.waitForTimeout(300);
  for (const [i, id] of ids.entries()) {
    const n = changed(quiet[i], await pixels(page, id));
    assert.ok(n > 100, `${id} draws a cursor line (${n} pixels changed)`);
  }
  await pointerAt(page, 'sync-0', 'pointerleave', 300, 100);
  await page.waitForTimeout(300);
  assert.ok(changed(quiet[2], await pixels(page, 'sync-2')) < 10, 'leaving takes the cursor away');

  await watchViews(page);
  await page.evaluate(() => { const el = document.getElementById('sync-0'); const r = el.getBoundingClientRect(); el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: r.left + 300, clientY: r.top + 100, deltaY: -300 })); });
  await page.waitForFunction(() => window.seen['sync-2']?.length);
  const first = await page.evaluate(() => window.seen);
  assert.deepEqual([first['sync-1'].at(-1).xStart, first['sync-2'].at(-1).xStart], [first['sync-0'].at(-1).xStart, first['sync-0'].at(-1).xStart], 'the group follows a zoom');
  await page.click('button[data-unlink]');
  await page.evaluate(() => { window.seen = {}; });
  await page.evaluate(() => { const el = document.getElementById('sync-0'); const r = el.getBoundingClientRect(); el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: r.left + 300, clientY: r.top + 100, deltaY: -300 })); });
  await page.waitForFunction(() => window.seen['sync-2']?.length);
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.seen);
  assert.equal(after['sync-1'], undefined, 'the unlinked chart does not follow');
  assert.ok(after['sync-0'].length > 0 && after['sync-2'].length > 0, 'the others still do');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('sync cursor: a lock button switches its chart between a shared and a local click lock', async () => {
  const { page, problems } = await open('sync-cursor/');
  await page.waitForFunction(() => window.draws.length >= 3);
  const lock = () => page.evaluate(() => document.getElementById('sync-0').getAttribute('lock'));
  assert.equal(await lock(), 'shared');
  await page.click('button[data-lock="sync-0"]');
  assert.equal(await lock(), 'local');
  await page.click('button[data-lock="sync-0"]');
  assert.equal(await lock(), 'shared');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('sync cursor: pointing at a series focuses the series of the same name on the chart that lists them in another order', async () => {
  const { page, problems } = await open('sync-cursor/');
  await page.waitForFunction(() => window.draws.length >= 5);
  await page.locator('#match-0').scrollIntoViewIfNeeded();
  await page.evaluate(() => addEventListener('inkproof-focus', e => (window.focusSeen ??= []).push([e.target.id, e.detail.series])));
  // Sweep the pointer over the first chart until it has focused its red series, whose counterpart is the second series of the other chart.
  const focusedOn = (id, series) => page.evaluate(([id, series]) => (window.focusSeen ?? []).some(e => e[0] === id && e[1] === series), [id, series]);
  for (const x of [150, 250, 400, 550, 650]) {
    for (let y = 10; y < 230 && !(await focusedOn('match-1', 1)); y += 2) {
      await pointerAt(page, 'match-0', 'pointermove', x, y);
      await page.waitForTimeout(15);
    }
  }
  const seen = await page.evaluate(() => window.focusSeen);
  assert.ok(await focusedOn('match-0', 0), `the first chart focuses its red series: ${JSON.stringify(seen)}`);
  assert.ok(await focusedOn('match-1', 1), `the second chart focuses its red series, the second: ${JSON.stringify(seen)}`);
  assert.ok(!(await focusedOn('match-1', 0)), 'the green series, which the first chart has no series for, is never focused');
  assert.ok(!seen.some(([id]) => id.startsWith('sync-')), 'charts that do not share by name are unaffected');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('cursor bind: the reading is the data position under the pointer', async () => {
  const { page, problems } = await open('cursor-bind/');
  await page.waitForFunction(() => window.draws.length >= 1);
  await page.evaluate(() => addEventListener('inkproof-pointer', e => (window.pointers ??= []).push(e.detail)));
  const quiet = await column(page, 'chart', 200);
  await pointerAt(page, 'chart', 'pointermove', 400, 150);
  await page.waitForFunction(() => window.pointers?.length);
  const at = await page.evaluate(() => window.pointers.at(-1));
  assert.ok(at.x > 1 && at.x < 30, JSON.stringify(at));
  const text = await page.locator('#reading').textContent();
  const [x, y] = text.match(/-?\d+(\.\d+)?/g).map(Number);
  assert.ok(Math.abs(x - at.x) < 1e-6 && Math.abs(y - at.y) < 1e-6, `${text} against ${JSON.stringify(at)}`);
  await pointerAt(page, 'chart', 'pointermove', 200, 150);
  await page.waitForFunction(t => document.getElementById('reading').textContent !== t, text);
  const moved = await page.evaluate(() => window.pointers.at(-1));
  assert.ok(moved.x < at.x, 'the reading follows the pointer');
  await page.waitForTimeout(300);
  assert.ok(changed(quiet, await column(page, 'chart', 200)) > 100, 'the element draws the cursor line');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('zoom fetch: zooming requests the samples of the new range and redraws', async () => {
  const { page, problems } = await open('zoom-fetch/');
  const requests = [];
  page.on('request', r => { if (r.url().endsWith('.bin')) requests.push({ url: r.url().split('/').pop(), range: r.headers().range }); });
  await page.reload();
  await page.waitForFunction(() => window.draws.length >= 2);
  assert.ok(requests.some(r => r.url === 'zoom-fetch-coarse.bin'), JSON.stringify(requests));
  const drawn = await page.evaluate(() => window.draws.length);
  const box = await page.locator('#chart').boundingBox();
  await page.mouse.move(box.x + 200, box.y + 150);
  await page.mouse.down();
  await page.mouse.move(box.x + 400, box.y + 150, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction(() => window.views.length >= 1);
  await page.waitForTimeout(500);
  const view = await lastView(page);
  const fine = requests.filter(r => r.url === 'zoom-fetch-fine.bin');
  assert.ok(fine.length > 0, JSON.stringify(requests));
  const [start, end] = fine.at(-1).range.match(/\d+/g).map(Number);
  assert.ok(start <= view.xStart && end >= view.xEnd - 1 && end - start < 4999, `${fine.at(-1).range} for ${JSON.stringify(view)}`);
  assert.ok(await page.evaluate(n => window.draws.length > n, drawn), 'the chart is drawn again');
  const zoomed = requests.length;
  const views = await page.evaluate(() => window.views.length);
  await page.mouse.dblclick(box.x + 300, box.y + 150);
  await page.waitForFunction(n => window.views.length > n, views);
  await page.waitForTimeout(500);
  const home = await lastView(page);
  assert.ok(home.xEnd - home.xStart > view.xEnd - view.xStart, `${JSON.stringify(home)} after ${JSON.stringify(view)}`);
  assert.ok(requests.slice(zoomed).some(r => r.url === 'zoom-fetch-coarse.bin'), JSON.stringify(requests.slice(zoomed)));
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('log scales 2: the cursor over the inverted chart shows in the chart below it', async () => {
  const { page, problems } = await open('log-scales2/');
  await page.waitForFunction(() => window.draws.length >= 10);
  const ids = await page.evaluate(() => [...document.querySelectorAll('inkproof-chart')].slice(-2).map(e => e.id || (e.id = 'inv-' + e.getAttribute('src'))));
  await page.locator('#' + ids[0]).scrollIntoViewIfNeeded();
  await pointerAt(page, ids[0], 'pointermove', 800, 150);
  await page.waitForFunction(id => !document.getElementById(id).shadowRoot.querySelector('.legend button')?.textContent.includes('(last)'), ids[1]);
  assert.deepEqual(problems, []);
  await page.close();
});

test('zoom ranger: the large chart has a legend naming its series, and the overview has none', async () => {
  const { page, problems } = await open('zoom-ranger/');
  await page.waitForFunction(() => window.draws.length >= 2);
  const legend = id => page.evaluate(id => [...document.getElementById(id).shadowRoot.querySelectorAll('.legend button')].map(b => b.textContent), id);
  const rows = await legend('ranger-main');
  assert.ok(rows.length === 1 && rows[0].includes('Busy'), rows.join('|'));
  assert.equal((await legend('ranger-overview')).length, 0);
  assert.deepEqual(problems, []);
  await page.close();
});

test('zoom ranger: dragging the overview sets the main chart range, and the overview keeps its own', async () => {
  const { page, problems } = await open('zoom-ranger/');
  await page.waitForFunction(() => window.draws.length >= 2);
  await page.evaluate(() => {
    window.seen = {};
    addEventListener('inkproof-view', e => (window.seen[e.target.id] ??= []).push(e.detail));
    addEventListener('inkproof-select', e => (window.picked ??= []).push(e.detail));
  });
  const box = await page.locator('#ranger-overview').boundingBox();
  const drag = async (x0, x1) => {
    await page.mouse.move(box.x + x0, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + x1, box.y + 60, { steps: 5 });
    await page.mouse.up();
  };
  await drag(650, 750);
  await page.waitForFunction(() => window.seen['ranger-main']?.length);
  const first = await page.evaluate(() => ({ main: window.seen['ranger-main'].at(-1), band: window.picked.at(-1), overview: window.seen['ranger-overview'] }));
  assert.ok(first.main.xEnd - first.main.xStart < 1000 && first.main.xEnd - first.main.xStart > 100, JSON.stringify(first.main));
  assert.equal(first.main.xStart, first.band.xStart);
  assert.equal(first.main.xEnd, first.band.xEnd);
  assert.equal(first.overview, undefined, 'the overview keeps its range');
  await drag(700, 600);
  await page.waitForTimeout(300);
  const moved = await page.evaluate(() => window.picked.at(-1));
  assert.ok(moved.xStart < first.band.xStart && Math.abs((moved.xEnd - moved.xStart) - (first.band.xEnd - first.band.xStart)) < 1e-6, `${JSON.stringify(first.band)} moved to ${JSON.stringify(moved)}`);
  await drag(650, 690);
  await page.waitForTimeout(300);
  const resized = await page.evaluate(() => window.picked.at(-1));
  assert.ok(resized.xEnd > moved.xEnd && Math.abs(resized.xStart - moved.xStart) < 1e-6, `${JSON.stringify(moved)} resized to ${JSON.stringify(resized)}`);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('zoom ranger xy: dragging a rectangle in the overview sets both ranges of the main chart', async () => {
  const { page, problems } = await open('zoom-ranger-xy/');
  await page.waitForFunction(() => window.draws.length >= 2);
  await page.evaluate(() => {
    window.seen = {};
    addEventListener('inkproof-view', e => (window.seen[e.target.id] ??= []).push(e.detail));
    addEventListener('inkproof-select', e => (window.picked ??= []).push(e.detail));
  });
  const box = await page.locator('#ranger-overview').boundingBox();
  const run = async (y0, y1) => { await page.evaluate(() => { window.picked = []; });
  await page.mouse.move(box.x + 300, box.y + y0); await page.mouse.down(); await page.mouse.move(box.x + 500, box.y + y1, { steps: 10 }); await page.mouse.up();
  await page.waitForTimeout(300); console.log('RUN', y0, y1, JSON.stringify(await page.evaluate(() => window.picked.slice(-1)))); };
  await run(60, 30);
  
  await page.waitForTimeout(1000); console.log(JSON.stringify([await page.evaluate(() => [window.seen, window.picked, document.getElementById('ranger-overview').getAttribute('interaction'), window.draws.length]), problems, box]));
  await page.waitForFunction(() => window.seen['ranger-main']?.length);
  const r = await page.evaluate(() => ({ main: window.seen['ranger-main'].at(-1), band: window.picked.at(-1), overview: window.seen['ranger-overview'] }));
  assert.equal(r.main.xStart, r.band.xStart);
  assert.equal(r.main.xEnd, r.band.xEnd);
  assert.equal(r.main.yStart, r.band.yStart);
  assert.equal(r.main.yEnd, r.band.yEnd);
  assert.ok(r.band.yEnd > r.band.yStart, JSON.stringify(r.band));
  assert.equal(r.overview, undefined, 'the overview keeps its range');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

const countPixels = (page, index, wanted) => page.evaluate(([index, wanted]) => {
  const canvas = document.querySelectorAll('inkproof-chart')[index].shadowRoot.querySelector('canvas');
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
  const counts = wanted.map(() => 0);
  for (let i = 0; i < d.length; i += 4)
    wanted.forEach(([r, g, b, a], k) => { if (d[i] === r && d[i + 1] === g && d[i + 2] === b && d[i + 3] === a) counts[k]++; });
  return counts;
}, [index, wanted]);

test('the composed shape pages draw their shapes in their colours', async () => {
  const pages = [
    ['candlestick/', 1, [[74, 182, 80, 255], [229, 66, 69, 255], [0, 0, 0, 255]]],
    ['box-whisker/', 17, [[0, 0, 0, 255], [238, 238, 238, 255]]],
    ['timeline-discrete/', 3, [[255, 0, 0, 255], [0, 255, 0, 255], [255, 165, 0, 255], [255, 255, 0, 255], [255, 204, 204, 255]]],
  ];
  for (const [path, charts, wanted] of pages) {
    const { page, problems } = await open(path);
    await page.waitForFunction(n => window.draws.length >= n, charts);
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), [], path);
    for (let i = 0; i < charts; i++) {
      const found = await countPixels(page, i, wanted);
      if (path !== 'timeline-discrete/' || i < 2) assert.ok(found.every(n => n > 0), `${path} chart ${i}: ${JSON.stringify(found)}`);
    }
    await page.close();
  }
});

test('annotations sit at the data positions they name, and stay there after a zoom', async () => {
  const { page, problems } = await open('annotations/');
  await page.waitForFunction(() => window.draws.length >= 1);
  // The plot of the 1920 pixel wide chart runs from column 60 to column 1900; the range's dashed edges are the only amber pixels that are not text.
  const band = () => page.evaluate(() => {
    const canvas = document.querySelector('inkproof-chart').shadowRoot.querySelector('canvas');
    const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
    const xs = [];
    for (let y = 100; y < 500; y += 7) for (let x = 0; x < canvas.width; x++) {
      const i = 4 * (y * canvas.width + x);
      if (d[i] === 255 && d[i + 1] === 193 && d[i + 2] === 7 && d[i + 3] === 255) xs.push(x);
    }
    return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
  });
  const column = (view, v) => 60 + (v - view.xStart) / (view.xEnd - view.xStart) * (1900 - 60);
  const near = (found, view, what) => {
    assert.ok(found, what + ': no shaded range drawn');
    assert.ok(Math.abs(found[0] - column(view, 9.3)) < 4 && Math.abs(found[1] - column(view, 18.5)) < 4, `${what}: ${JSON.stringify(found)} against ${column(view, 9.3)}, ${column(view, 18.5)}`);
  };
  near(await band(), { xStart: 1, xEnd: 30 }, 'full range');
  const chart = page.locator('inkproof-chart');
  const box = await chart.boundingBox();
  await page.mouse.move(box.x + column({ xStart: 1, xEnd: 30 }, 14), box.y + 300);
  await page.mouse.wheel(0, -300);
  await settled(page, 1);
  const zoomed = await lastView(page);
  assert.ok(zoomed.xEnd - zoomed.xStart < 25, JSON.stringify(zoomed));
  await page.waitForTimeout(200);
  near(await band(), zoomed, 'zoomed');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('tooltip and legend: the tooltip names the nearest point, the legend reads each series at the cursor and toggles it', async () => {
  const { page, problems } = await open('tooltip-legend/');
  await page.waitForFunction(() => window.draws.length >= 1);
  await page.evaluate(() => addEventListener('inkproof-pointer', e => (window.pointers ??= []).push(e.detail)));
  await page.evaluate(() => addEventListener('inkproof-series', e => (window.toggles ??= []).push(e.detail)));
  const shadow = (sel) => page.evaluate(sel => [...document.querySelector('inkproof-chart').shadowRoot.querySelectorAll(sel)].map(e => e.textContent), sel);
  const numbers = text => text.match(/-?\d+(\.\d+)?/g).map(Number);
  await pointerAt(page, 'chart', 'pointermove', 400, 150);
  await page.waitForFunction(() => window.pointers?.length);
  const at = await page.evaluate(() => window.pointers.at(-1));
  await page.waitForFunction(() => document.querySelector('inkproof-chart').shadowRoot.querySelector('.tip')?.textContent);
  const [tip] = await shadow('.tip');
  assert.ok(tip.startsWith('Value'), `the tooltip names the series as uPlot's default does: ${tip}`);
  const [x, y] = numbers(tip.replace(/^Value/, ''));
  assert.ok(Math.abs(x - at.x) <= 0.5 + 1e-6, `tooltip names x = ${x}, the pointer is at ${at.x}`);
  const rows = await shadow('.legend button');
  assert.equal(rows.length, 3);
  const values = rows.map(r => numbers(r.replace(/^Value/, ''))[0]);
  assert.ok(values.includes(y), 'the legend row of the tooltip series shows the tooltip value, which is its value at the nearest x');
  const before = await page.evaluate(() => window.draws.length);
  await page.locator('inkproof-chart button[data-series="1"]').click();
  await page.waitForFunction(() => window.toggles?.length, null, { timeout: 3000 });
  assert.deepEqual(await page.evaluate(() => window.toggles.at(-1)), { series: 1, hidden: true });
  await page.waitForFunction(n => window.draws.length > n, before);
  assert.equal(await page.evaluate(() => document.querySelector('inkproof-chart').shadowRoot.querySelector('button[data-series="1"]').getAttribute('aria-pressed')), 'false');
  for (const px of [200, 300, 400, 500, 600]) {
    await pointerAt(page, 'chart', 'pointermove', px, 150);
    await page.waitForTimeout(100);
    const [t] = await shadow('.tip');
    assert.ok(t?.startsWith('Value'), `the tooltip still names a series: ${t}`);
  }
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('tooltip and legend: the series away from the pointer are drawn dimmed, with their legend entries, and restored when it leaves', async () => {
  const { page, problems } = await open('tooltip-legend/');
  await page.waitForFunction(() => window.draws.length >= 1);
  await page.evaluate(() => addEventListener('inkproof-focus', e => (window.focused ??= []).push(e.detail.series)));
  // The pixels within 40 of each series' full colour, which a series drawn at 0.3 opacity over white has none of.
  const strong = () => page.evaluate(() => {
    const canvas = document.querySelector('inkproof-chart').shadowRoot.querySelector('canvas');
    const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const count = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) {
      [[255, 0, 0], [0, 128, 0], [0, 0, 255]].forEach(([r, g, b], k) => {
        if (Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) < 40) count[k]++;
      });
    }
    return count;
  });
  const opacities = () => page.evaluate(() => [...document.querySelector('inkproof-chart').shadowRoot.querySelectorAll('.legend button')].map(b => Number(b.style.opacity || 1)));
  const before = await strong();
  assert.ok(before.every(n => n > 100), `every series is drawn: ${before}`);
  let series = null;
  for (let y = 20; y < 300 && series === null; y += 6) {
    await pointerAt(page, 'chart', 'pointermove', 400, y);
    await page.waitForTimeout(60);
    series = await page.evaluate(() => window.focused?.at(-1) ?? null);
  }
  assert.notEqual(series, null, 'the pointer comes within range of a series');
  await page.waitForTimeout(300);
  const during = await strong();
  for (const k of [0, 1, 2]) {
    if (k === series) assert.ok(during[k] > 0.8 * before[k], `series ${k} keeps its colour: ${before[k]} to ${during[k]}`);
    else assert.ok(during[k] < 0.3 * before[k], `series ${k} is dimmed: ${before[k]} to ${during[k]}`);
  }
  assert.deepEqual((await opacities()).map((o, k) => k === series || o < 1), [true, true, true]);
  assert.ok((await opacities()).some(o => o < 1), 'a dimmed series has its legend entry dimmed');
  await pointerAt(page, 'chart', 'pointerleave', 400, 20);
  await page.waitForFunction(() => window.focused.at(-1) === null);
  await page.waitForTimeout(300);
  const after = await strong();
  after.forEach((n, k) => assert.ok(n > 0.8 * before[k], `series ${k} is restored: ${before[k]} to ${n}`));
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

// Static legends: the pages whose uPlot demo has a key without values.
const barNames = ['Lib Size (KB)', 'Render Time (ms)', 'Peak Heap (MB)', 'Final Heap (MB)', 'Interact 10s (ms)', 'Toggle 6x (ms)', 'Random line'];
for (const [path, chart, expected] of [['grouped-bars/', 0, ['Metric 1', 'Metric 2', 'Metric 3']], ['multi-bars/', 2, barNames], ['multi-bars/', 3, barNames], ['scatter/', 0, ['Region A', 'Region B', 'Region C', 'Region D']], ['scatter/', 1, ['Value', 'Value', 'Value', 'Value']]]) {
  test(`${path.slice(0, -1)} chart ${chart}: the static legend names the series as uPlot's does, lists no values and hides a series on a click`, async () => {
    const { page, problems } = await open(path);
    const rows = () => page.evaluate(i => [...document.querySelectorAll('inkproof-chart')[i].shadowRoot.querySelectorAll('.legend button')].map(b => b.textContent), chart);
    await page.waitForFunction(i => document.querySelectorAll('inkproof-chart')[i]?.shadowRoot?.querySelector('.legend button'), chart);
    const names = await rows();
    assert.deepEqual(names, expected);
    assert.ok(names.every(n => !n.includes(':') && !n.includes('(last)')), `no values in ${names}`);
    const before = await page.evaluate(() => window.draws.length);
    await page.evaluate(i => document.querySelectorAll('inkproof-chart')[i].shadowRoot.querySelector('.legend button').click(), chart);
    await page.waitForFunction(n => window.draws.length > n, before);
    const afterFirst = await page.evaluate(() => window.draws.length);
    await page.evaluate(i => [...document.querySelectorAll('inkproof-chart')[i].shadowRoot.querySelectorAll('.legend button')].at(-1).click(), chart);
    await page.waitForFunction(n => window.draws.length > n, afterFirst);
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
    await page.close();
  });
}

test('scatter: the tooltip over the bubble chart names the nearest bubble by its label, series and size', async () => {
  const { page, problems } = await open('scatter/');
  await page.waitForFunction(() => window.draws.length >= 2);
  const seen = new Set();
  for (const [x, y] of [[400, 200], [900, 300], [1400, 400]]) {
    const { tip } = await hover(page, 0, x, y);
    assert.match(tip, /Country \d+/, tip);
    assert.match(tip, /Region [A-D]/, tip);
    seen.add(tip);
  }
  assert.ok(seen.size > 1, 'the tooltip follows the pointer');
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

test('scatter: the tooltip for a right-axis bubble gives its y on the right axis', async () => {
  const { page, problems } = await open('scatter/');
  await page.waitForFunction(() => window.draws.length >= 2);
  const ys = [];
  for (let x = 100; x < 1800; x += 120) {
    for (let y = 40; y < 560; y += 40) {
      const { tip } = await hover(page, 0, x, y);
      const m = /^Region A, [^:]*: [^,]*, (-?[\d.]+),/.exec(tip);
      if (m) ys.push(Number(m[1]));
    }
  }
  assert.ok(ys.length > 0, 'a region A bubble was found');
  assert.ok(ys.every(v => v <= 0), `region A's y values are the negated ones: ${ys}`);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});

// Legends that read values: each entry starts with the name uPlot gives the series, `Value` where the demo gives none.
for (const [path, chart, expected] of [['missing-data/', 0, ['CPU', 'RAM', 'TCP Out']], ['missing-data/', 1, ['Value']], ['points/', 0, ['Value', 'Value', 'Value', 'Value']], ['axis-control/', 0, ['sin(x)']], ['zoom-wheel/', 0, ['One', 'Two']], ['area-fill/', 0, ['Value', 'Value', 'Value']], ['timezones-dst/', 0, ['2019']], ['timezones-dst/', 11, ['2019']], ['months/', 0, ['Value']], ['gradients/', 0, ['Trends']], ['gradients/', 1, ['Over/Under']], ['gradients/', 3, ['Tank 1 (red = high pressure)', 'Tank 2 (red = low pressure)']]]) {
  test(`${path.slice(0, -1)} chart ${chart}: the legend names the series ${expected.join(', ')}`, async () => {
    const { page, problems } = await open(path);
    await page.waitForFunction(i => document.querySelectorAll('inkproof-chart')[i]?.shadowRoot?.querySelector('.legend button'), chart);
    const names = await page.evaluate(i => [...document.querySelectorAll('inkproof-chart')[i].shadowRoot.querySelectorAll('.legend button')].map(b => b.textContent), chart);
    assert.equal(names.length, expected.length);
    names.forEach((n, i) => assert.ok(n.startsWith(expected[i]), `${n} starts with ${expected[i]}`));
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
    await page.close();
  });
}

// Pages whose legend reads a group of values at each x: the number of entries of each chart, in page order.
for (const [path, counts] of Object.entries({ 'candlestick/': [5], 'box-whisker/': Array(17).fill(5), 'timeline-discrete/': [3, 3, 3, 3], 'latency-heatmap/': [3, 3, 3, 3] })) {
  test(`${path.slice(0, -1)}: each chart's legend reads its group of values at the cursor`, async () => {
    const { page, problems } = await open(path);
    const rows = () => page.evaluate(() => [...document.querySelectorAll('inkproof-chart')].map(e => [...e.shadowRoot.querySelectorAll('.legend .entry')].map(b => b.textContent)));
    await page.waitForFunction(n => [...document.querySelectorAll('inkproof-chart')].every(e => e.shadowRoot?.querySelector('.legend .entry')) && document.querySelectorAll('inkproof-chart').length === n, counts.length);
    assert.deepEqual((await rows()).map(r => r.length), counts);
    assert.ok((await rows()).flat().every(t => !t.includes('NaN')), 'no entry reads NaN');
    const read = async fraction => {
      await page.evaluate(fraction => {
        const el = document.querySelector('inkproof-chart');
        const r = el.getBoundingClientRect();
        el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, clientX: r.left + 60 + (r.width - 80) * fraction, clientY: r.top + r.height / 2 }));
      }, fraction);
      await page.waitForFunction(() => !document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend .entry')?.textContent.includes('(last)'));
      return (await rows())[0].join('|');
    };
    const [a, b] = [await read(0.2), await read(0.7)];
    assert.notEqual(a, b, 'the legend reads the group at the cursor');
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
    await page.close();
  });
}

// The pages whose charts carry a legend: the number of entries of each chart, in page order.
const legends = {
  'annotations/': [2], 'arcsinh-scales/': [1], 'months/': [1], 'timezones-dst/': Array(12).fill(1), 'cursor-bind/': [3], 'custom-scales/': [3, 3, 3], 'gradients/': [1, 1, 1, 2, 1], 'high-low-bands/': [3, 2, 2, 4],
  'line-paths/': [1, 1, 1, 1], 'log-scales/': [12, 12], 'log-scales2/': [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 'missing-data/': [3, 1],
  'path-gap-clip/': [2, 3, 3, 3, 3], 'points/': [4, 1, 1, 1], 'stacked/': [5, 4], 'sync-cursor/': [3, 3, 3, 2, 2],
  'zoom-fetch/': [1], 'zoom-touch/': [2], 'zoom-variations/': Array(10).fill(1), 'zoom-wheel/': [2],
};

// Where the cursor reads two different values, as fractions of the plot, for the pages whose data is flat at 0.2 and 0.7.
const cursorAt = { 'timezones-dst/': [0.0833, 0.3], 'months/': [0, 0.5] };

for (const [path, counts] of Object.entries(legends)) {
  test(`${path.slice(0, -1)}: each chart has a legend entry for each series, and the values follow the cursor and hide the series`, async () => {
    const { page, problems } = await open(path);
    const rows = () => page.evaluate(() => [...document.querySelectorAll('inkproof-chart')].map(e => [...e.shadowRoot.querySelectorAll('.legend button')].map(b => b.textContent)));
    await page.waitForFunction(n => [...document.querySelectorAll('inkproof-chart')].every(e => e.shadowRoot?.querySelector('.legend button')) && document.querySelectorAll('inkproof-chart').length === n, counts.length);
    assert.deepEqual((await rows()).map(r => r.length), counts);
    assert.ok((await rows()).flat().every(t => !t.includes('NaN')), 'a missing value reads as a dash');
    const before = await page.evaluate(() => window.draws.length);
    const read = async fraction => {
      await page.evaluate(fraction => {
        const el = document.querySelector('inkproof-chart');
        const r = el.getBoundingClientRect();
        el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, clientX: r.left + 60 + (r.width - 80) * fraction, clientY: r.top + r.height / 2 }));
      }, fraction);
      await page.waitForFunction(() => !document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend button')?.textContent.includes('(last)'));
      return (await rows())[0].join('|');
    };
    const [first, second] = cursorAt[path] ?? [0.2, 0.7];
    const [a, b] = [await read(first), await read(second)];
    assert.notEqual(a, b, 'the legend reads the series at the cursor');
    await page.evaluate(() => document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend button').click());
    await page.waitForFunction(n => window.draws.length > n, before);
    assert.equal(await page.evaluate(() => document.querySelector('inkproof-chart').shadowRoot.querySelector('.legend button').getAttribute('aria-pressed')), 'false');
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
    await page.close();
  });
}

for (const [path, chart, density] of [['scatter/?seed=1', 1, true], ['zoom-wheel/', 0, true], ['area-fill/?seed=1', 0, true], ['million/', 0, true]]) {
  test(`${path} draws its saturated pixels over the same part of its plot at device pixel ratio 2 as at 1`, async () => {
    const measure = async scale => {
      const context = await browser.newContext({ deviceScaleFactor: scale });
      const page = await context.newPage();
      await page.goto(base + path);
      await page.waitForFunction(i => document.querySelectorAll('inkproof-chart')[i]?.shadowRoot?.querySelector('canvas'), chart, { timeout: 60000 });
      const saturated = i => {
        const c = document.querySelectorAll('inkproof-chart')[i].shadowRoot.querySelector('canvas');
        const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
        const g = t.getContext('2d'); g.drawImage(c, 0, 0);
        const d = g.getImageData(0, 0, t.width, t.height).data;
        let n = 0, x1 = 0, y1 = 0;
        for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) {
          const k = (y * t.width + x) * 4;
          if (Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]) > 100) { n++; if (x > x1) x1 = x; if (y > y1) y1 = y; }
        }
        return { n: n / (t.width * t.height), x: x1 / t.width, y: y1 / t.height };
      };
      await page.waitForFunction(`(${saturated})(${chart}).n > 0`, null, { timeout: 60000, polling: 250 });
      const r = await page.evaluate(saturated, chart);
      await context.close();
      return r;
    };
    const [one, two] = [await measure(1), await measure(2)];
    assert.ok(one.n > 0, 'something saturated is drawn');
    assert.ok(Math.abs(one.x - two.x) < 0.05 && Math.abs(one.y - two.y) < 0.05, `${JSON.stringify(one)} ${JSON.stringify(two)}`);
    assert.ok(!density || Math.abs(two.n / one.n - 1) < 0.35, `${JSON.stringify(one)} ${JSON.stringify(two)}`);
  });
}

for (const [path, index, series, label] of [['scatter/', 1, [1, 2], 'scatter'], ['points/', 0, [1, 2], 'points'], ['sync-cursor/', 0, [1, 2], 'sync cursor']]) {
  test(`${label}: hiding and showing a series uploads no buffer again, and the draw follows the click`, async () => {
    const { page, problems } = await open(path);
    await page.waitForFunction(() => window.draws.length >= document.querySelectorAll('inkproof-chart').length, null, { timeout: 60000 });
    await page.waitForTimeout(1000);
    const chart = page.locator('inkproof-chart').nth(index);
    const toggle = async n => {
      const before = await page.evaluate(() => window.draws.length);
      const started = Date.now();
      await chart.locator(`button[data-series="${n}"]`).dispatchEvent('click');
      await page.waitForFunction(count => window.draws.length > count, before, { timeout: 60000 });
      return Date.now() - started;
    };
    const frame = await page.evaluate(() => window.draws.length);
    const times = [];
    for (const n of [...series, ...series]) times.push(await toggle(n));
    console.log(`${label} toggle times (ms): ${times.join(', ')}`);
    const later = await page.evaluate(frame => window.uploads.filter(u => u.frame >= frame).length, frame);
    if (later) console.log(JSON.stringify(await page.evaluate(frame => window.uploads.filter(u => u.frame >= frame).map(u => [u.frame, u.size]), frame)));
    assert.equal(later, 0, 'a toggle uploads no buffer again');
    assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
    await page.close();
  });
}

const wheelPrevented = page => page.evaluate(() => {
  window.wheels = [];
  addEventListener('wheel', e => window.wheels.push(e.defaultPrevented), { passive: false });
});

test('a chart that does not zoom lets the wheel scroll the page over its plot', async () => {
  const { page, problems } = await open('points/');
  await page.setViewportSize({ width: 900, height: 600 });
  await page.waitForFunction(() => document.querySelectorAll('inkproof-chart').length === 4 && [...document.querySelectorAll('inkproof-chart')].every(c => c.shadowRoot?.querySelector('canvas')));
  await wheelPrevented(page);
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => scrollTo(0, 0));
    const chart = page.locator('inkproof-chart').nth(i);
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    const before = await page.evaluate(() => ({ scroll: scrollY, views: window.views.length }));
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, await page.evaluate(() => scrollY + innerHeight < document.documentElement.scrollHeight - 100 ? 100 : -100));
    await page.waitForFunction(y => scrollY !== y, before.scroll);
    assert.equal(await page.evaluate(() => window.views.length), before.views, `chart ${i} view unchanged`);
  }
  const wheels = await page.evaluate(() => window.wheels);
  assert.ok(wheels.length > 0 && wheels.every(p => !p), `wheels prevented: ${wheels}`);
  assert.deepEqual(problems, []);
  await page.close();
});

test('a chart that zooms takes the wheel over its plot', async () => {
  const { page, problems, at } = await openZoom('zoom-wheel/');
  await wheelPrevented(page);
  const [x, y] = at(200, 150);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -100);
  await settled(page, 1);
  assert.deepEqual(await page.evaluate(() => window.wheels), [true]);
  assert.deepEqual(problems, []);
  await page.close();
});

test('legends sit centred under their plot', async () => {
  const { page, problems } = await open('area-fill/');
  await page.waitForFunction(() => document.querySelector('inkproof-chart')?.shadowRoot?.querySelector('.legend button'));
  const centres = await page.evaluate(() => {
    const root = document.querySelector('inkproof-chart').shadowRoot;
    const c = root.querySelector('canvas').getBoundingClientRect();
    const buttons = [...root.querySelectorAll('.legend button')].map(b => b.getBoundingClientRect());
    return { canvas: (c.left + c.right) / 2, legend: (Math.min(...buttons.map(b => b.left)) + Math.max(...buttons.map(b => b.right))) / 2, below: Math.min(...buttons.map(b => b.top)) >= c.bottom - 1 };
  });
  assert.ok(Math.abs(centres.canvas - centres.legend) < 40, `legend centre ${centres.legend} plot centre ${centres.canvas}`);
  assert.ok(centres.below, 'the legend is below the plot');
  assert.deepEqual(problems, []);
  await page.close();
});

describe('browser', { concurrency: Math.max(1, Math.min(5, availableParallelism() - 1)) }, () => {
  for (const [name, fn] of tests) it(name, fn);
});

test('latency-heatmap: the bucket sliders rebuild the outlined histogram', async () => {
  const { page, problems } = await open('latency-heatmap/');
  const legend = () => page.evaluate(() => {
    const el = document.getElementById('outlined');
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, clientX: r.left + 60 + (r.width - 80) * 0.3, clientY: r.top + r.height / 2 }));
    return [...el.shadowRoot.querySelectorAll('.legend .entry')].map(b => b.textContent).join('|');
  });
  await page.waitForFunction(() => document.getElementById('outlined').shadowRoot?.querySelector('.legend .entry'));
  const before = await legend();
  await page.evaluate(() => { const s = document.getElementById('binsize'); s.value = '25'; s.dispatchEvent(new Event('input')); });
  await page.waitForFunction(() => document.getElementById('cursize').textContent === '25');
  await page.waitForFunction(b => {
    const el = document.getElementById('outlined');
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0, clientX: r.left + 60 + (r.width - 80) * 0.3, clientY: r.top + r.height / 2 }));
    return [...el.shadowRoot.querySelectorAll('.legend .entry')].map(x => x.textContent).join('|') !== b;
  }, before);
  assert.deepEqual(problems.filter(p => !p.includes('willReadFrequently')), []);
  await page.close();
});
