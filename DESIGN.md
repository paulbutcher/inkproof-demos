# Inkproof.Demos design

## Layout

- Each demo is a page under `app/web/<demo>/` (an `index.html` and a two-line `main.js` that mounts the one shared `app/web/Main.lean`, naming the page in the mount flags) plus a native module `Inkproof/Demos/<Demo>.lean` that holds its data and compiles it to a display list. Native modules do not import Lasm, so they are built and tested with `lake`; `Inkproof/Demos/Pages/<Demo>.lean` registers the chart element with the command list. One shared program means Lasm compiles the Lean once for the whole site, not once per page.
- `app/vite.config.js` makes every directory under `app/web/` a page, with `base: './'` so the site works from `/inkproof-demos/`. `scripts/build-site.sh` builds the native library, installs the pinned npm packages and writes `_site/`.
- The browser side has no third-party runtime code: the npm packages are Lasm and Vite (build time) and the two Web ships (the generated GPU interpreter and the custom-element shim), taken from the pinned `inkproof-web` package.

## Data

uPlot's demos draw random data; these use a fixed hash so each visit shows the same chart.

`Data.gauss` sums twelve `RandomSampling.nat` draws instead of using `standardNormal`, because the charts' data and their theorems are exact `Rat`, and a `Float` draw would have to be converted back with a rounding the theorems could not state.

## Zooming charts

A zoom page draws its lines once, in data coordinates, and `Zoom.Chart.commands` draws them under each visible range with Gpu's `viewTile`, so a frame after the first uploads only the axes, which are in pixels and follow the range. Zoom and pan state is Web's `Nav`: the page listens for `inkproof-view`, builds the scene for that range and gives it to `Host.setScene`, which keeps the state. Each chart numbers its buffers from its own range, since every chart draws on one WebGL context, and starts again when the context is lost.

## Composed shapes

Candles, boxes and timeline bars are rectangles, strips and markers placed in pixels from a pane's scales (`Pane`), a category at a time, so their properties (a body spans open to close, a box's quartiles lie in order) are tested on the shapes themselves. A pixel takes the colour of the last command that covers it and translucent colours are not blended, so a shaded range that must show the data through it is drawn under the data, in data coordinates, while its dashed edges and label box are drawn in pixels over it.

## Lean core in the pages

Totals, extremes, superscript exponents and decimal constants are Init's (`Array.sum`, `Array.max?`, `List.min?`, `Nat.toSuperscriptString`, `Rat.ofScientific`), not the site's own. They are plain structural code with no JavaScript FFI, so they run under Lasm unchanged; the pages are built under Lasm to check it.

## Benchmark

`bench/` draws uPlot's `bench/uPlot.html` chart from its `data.json`, fetched and prepared by the page, and `bench/uplot.html` is that page run against uPlot from npm (a development dependency of `app/`, copied beside it by `vite.config.js`). Both set `window.benchDone` to the milliseconds from building the chart to its first frame. The page has its own program, `BenchMain.lean`, so its size is that of one chart; its imports are narrow because every module a program links runs its constants when it starts, which costs the shared program of the other pages over a second. `app/bench.mjs` drives each browser GUILD_BROWSERS names, through Playwright or `safaridriver`, reading sizes from the resource timing and breakdowns from a Chromium trace; V8 emits no trace events for WebAssembly, so the time of a task outside every event counts as script.

`bench/10m/` draws uPlot's `bench/uPlot-10M.html`, with its own program (`Bench10mMain.lean`) over `Pages/BenchSeries.lean`. The data is in hundredths from a seeded generator, so each series' columns are cut from a pyramid that is dropped at once; each series is a part the legend hides without tessellating again. The 10M page's `setData` is the columns cut again from the samples and the scene set on the element, timed to the next frame (`window.benchRedraw`), where uPlot's is timed to a microtask; `window.benchPrep` is the data generation on both.

Every module a program links runs its top-level constants when the program starts, so a page would pay for every demo's data. Data that costs real time (the million samples, the latency draws, the heatmap samples, the 500001-point series) is therefore a function of its size marked `@[never_extract]`, and the page that draws it calls it once and passes the result on; without the mark, the compiler hoists a call with constant arguments into a constant again.
