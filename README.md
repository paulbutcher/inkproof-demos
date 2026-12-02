# Inkproof.Demos

Part of Inkproof. Released under the Apache 2.0 license; see `LICENSE`.

The [uPlot demos](https://leeoniya.github.io/uPlot/demos/index.html), recreated with the Inkproof libraries and published at https://paulbutcher.github.io/inkproof-demos/. An application, not a library: nothing depends on it. Each release tag is a version of the site.

## What it does

- Show the Area Fill demo, three series with filled areas and linear axes, from uPlot's page of that name: `Inkproof.Demos.AreaFill.chart`, `Inkproof.Demos.axes`, at `area-fill/`, with a legend giving each series at the cursor under the plot, a dotted cursor with a marker on each series and a click on an entry hiding its series; `?seed=<n>` fixes the random data (`Browser.seed`).
- Show the Points demo, four charts of random walks with markers and gaps, from uPlot's page of that name: `Inkproof.Demos.Points.multiParts`, `Points.singleParts`, `Points.sparseParts`, at `points/`, a legend click drawing again from retained layers.
- Show the Scatter & Bubble demo, 200 bubbles sized by area on two y axes and four clouds of 10000 markers, from uPlot's `scatter.html`: `Browser.bubbleTraces` and `scatterChart`, at `scatter/`, with a static legend naming the bubble regions and the clouds, a tooltip naming the nearest bubble (`Scatter.bubbleLabel`), a click hiding a region or cloud without tessellating or uploading the others again (`Scatter.regionDisplay`, `Scatter.cloudTraces`, `Scatter.cloudDisplay`); `?seed=<n>` fixes the random clouds.
- Show the Sparklines demo, ten stocks' volumes and closing prices as 150 by 30 charts sharing one WebGL context, and the Sparklines (w/ floating bars) demo, a line with floating bars either side of zero, from uPlot's `sparklines.html` and `sparklines-bars.html`: `Inkproof.Demos.Sparklines.chart`, `SparklinesBars.chartSplit`, at `sparklines/` and `sparklines-bars/`.
- Show the Multi-Bars and Grouped and stacked bars demos, bars over categories with values written at their ends, per-bar colours, separate scales per series and stacked or horizontal layouts, from uPlot's `multi-bars.html` and `bars-grouped-stacked.html`: `Inkproof.Demos.Bars.Chart`, `MultiBars.benchmark`, `MultiBars.series`, `GroupedBars.charts`, at `multi-bars/` and `grouped-bars/`, with legend entries named as on uPlot's pages (`Bars.Series.name`, `Bars.Line.name`, `Scatter.Cloud.name`) and axes drawn as uPlot's faint ones (`Axes.style`), axis labels set in one text style (`Axes.text`) and bar labels, legend and tooltip formatted by one number format (`Axes.numbers`); `?seed=<n>` fixes the random durations and benchmark line of Multi-Bars.
- Show the Latency Heatmap demo, 35k latencies of a skew normal as translucent cells, counted in buckets coloured by hue (5 ms by default), and as histograms with sliders for the bucket size and offset, from uPlot's `latency-heatmap.html`: `Inkproof.Demos.LatencyHeatmap.samplesDisplay`, `bucketsDisplay` and `Inkproof.Demos.LatencyHistogram.chart`, at `latency-heatmap/`, with a legend reading each column's, or each bucket's, counts at the cursor (`Browser.valueGroup`, `Browser.groupsAccess`).
- Show the Heatmap / Scatter demo, 45k latencies counted in 15 second by 2 ms cells, from the same page: `Inkproof.Demos.HeatmapCells.display`, at `heatmap-cells/`.
- Show the Timezones & DST demo, six days of hourly data in UTC and in London and Chicago across each zone's 2019 daylight-saving changes, from uPlot's `timezones-dst.html`: `Inkproof.Demos.CalendarTime.dstSpecs`, `Zone.offset`, `Spec.chart`, with the day or month context line under the ticks from `Spec.tickContexts`, at `timezones-dst/`.
- Show the Months demo, three years of monthly levels with ticks on the first of each month and the year line under them (`Spec.tickContexts`), from uPlot's `months.html`: `Inkproof.Demos.CalendarTime.monthSpec`, at `months/`; `?seed=<n>` fixes the random data.
- Show the ArcSinh Scales demo, values of either sign from a thousandth to a thousand on an arcsinh y axis with a slider for the linear threshold, from uPlot's `arcsinh-scales.html`: `Inkproof.Demos.ArcsinhScales.chart`, `yPixel`, `yValue`, at `arcsinh-scales/`.
- Show the Custom Scales demo, a Weibull plot with confidence bands on linear, log and log(-log(1 - y)) y scales, from uPlot's `custom-scales.html`: `Inkproof.Demos.CustomScales.Spec.chart`, `yPixel`, `yValue`, at `custom-scales/`.
- Tick time and value axes by the pixels wanted between ticks, with numeric dates, 12-hour clocks and labels without trailing zeros, as uPlot does: `Axes.spacedTicks`, `Axes.spacedTimeTicks`, `Axes.numericDates`, `Axes.twelveHour`, `Lines.Chart.timeStyle` and `spaced`.
- Show the Log Scales demo, twelve servers' player counts over a day on log and linear y axes with unreported samples as gaps, from uPlot's `log-scales.html`: `Inkproof.Demos.LogScales.specs`, `Spec.chart`, with faint minor gridlines between log decades (`Spec.yMinor`, `Axes.minorGrid`) and a chart title, at `log-scales/`.
- Show the Log Scales 2 demo, the same data on linear, log10 and log2 y axes with zero and negative values as gaps, from uPlot's `log-scales2.html` (charts 1 to 4 and 7 to 10), and the inverted log charts on a time axis: `Inkproof.Demos.LogScales2.specs`, `Spec.chart`, with faint minor gridlines between log10 decades (`Spec.yMinor`, `Axes.minorGrid`) a chart title, and a ring at each sample, at `log-scales2/`.
- Show the Axis Control demo, half a million points on a fixed y range with a red right axis and axis titles, from uPlot's `axis-control.html`: `Inkproof.Demos.AxisControl.chart`, at `axis-control/`.
- Show the Missing Data, High-Low Bands and Path Gap Clip demos, lines and bands over Unix-time x axes with gaps drawn as gaps, and stepped and spline joins, from uPlot's `missing-data.html`, `high-low-bands.html` and `path-gap-clip.html`: `Inkproof.Demos.Lines.Chart`, at `missing-data/`, `high-low-bands/` and `path-gap-clip/`.
- Show a million samples with twelve one-sample spikes drawn two ways, one sample per pixel column against the lowest and highest per column from Core's pyramid, and count the spikes each keeps: `Inkproof.Demos.Million.naiveChart`, `Million.inkproofChart`, at `million/`.
- Show three dense series of 55,550 samples as per-column envelopes, with the highest value of each in the data and as drawn, under a time axis and percent and MB value axes: `Inkproof.Demos.ServerEvents.chart`, `axes`, at `server-events/`.
- Measure the 55,550-sample server events chart as uPlot's README does, against uPlot 1.6.32 on the same machine and browsers: `Inkproof.Demos.Bench.prepare`, `chart`, at `bench/`, and `npm run bench` in `app/`, which writes `app/bench-results/results.json` and `table.md`.
- Measure uPlot's 10M-point benchmark page, with its `setData` redraw times, beside uPlot 1.6.32: `Inkproof.Demos.BenchSeries.Spec.samples`, `extents`, `Spec.parts`, at `bench/10m/`, run by `npm run bench` too.
- Measure uPlot's 600-series page (600 series of 8,000 points, 1920 by 800) beside uPlot 1.6.32, with frames drawn as segments: at `bench/600-series/`, run by `npm run bench` too.
- Zoom and pan a line chart with the wheel, a drag, a shift-drag box and a two-finger pinch, redrawing under each visible range from buffers uploaded once, and reset it to the full range, from uPlot's `zoom-wheel.html`, `zoom-touch.html` and `zoom-variations.html` and a reset button that uPlot's demos lack: `Inkproof.Demos.Zoom.Chart.commands`, `Zoom.Chart.config`, with an optional unit ending the left axis labels (`Zoom.Chart.unit`, `axesWith`, `axisDisplayWith`, `textsWith`), at `zoom-wheel/`, `zoom-touch/`, `zoom-variations/` and `zoom-reset-range/`.
- Link charts so a pointer move draws the cursor on all of them and a zoom moves them together, from uPlot's `sync-cursor.html`, with an unlink and relink button, and a pair of charts that share the focused series by name: `Inkproof.Demos.Linked.syncCharts`, `Inkproof.Demos.Linked.matchCharts`, at `sync-cursor/`.
- Draw a cursor at the data position under the pointer and show that position as a reading, from `cursor-bind.html`: `Linked.cursorBindChart`, at `cursor-bind/`; `?seed=<n>` fixes the random data.
- Zoom a chart to a dragged range and fetch the samples of that range from a data file by byte range, from `zoom-fetch.html`: `Linked.windowOf`, `Linked.points`, `Linked.fetched`, at `zoom-fetch/`.
- Select a range by dragging a small overview chart, and show it on a large chart that follows, from `zoom-ranger.html`: `Linked.rangerCharts`, at `zoom-ranger/`.
- Select a rectangle on a small overview chart and show its x and y ranges on a large chart that follows, from `zoom-ranger-xy.html`: `Linked.rangerCharts` with `select-xy`, at `zoom-ranger-xy/`.
- Show open, high, low and close as candles with wicks and a volume bar on a second scale, from `candlestick-ohlc.html`: `Candles.candles`, `Candles.shapes`, at `candlestick/`.
- Draw a chart in the dark theme: `Frame.theme`, `Lines.Chart.theme`, `Axes.styled` and `Browser.Pixels.theme` give its axes, gridlines and background the theme's colours; Line Paths and Path Gap Clip set `theme="dark"`.
- Highlight the box, candle, bar, state or note under the pointer and describe it in a tooltip: `Hover.boxItems`, `Hover.candleItems`, `Hover.barItems`, `Hover.spanItems`, `Hover.markItems`, with `highlight="on"` on Box and Whisker, Candlestick, Grouped Bars, Multi Bars, Timeline and Annotations.
- Show box and whisker plots of grouped runs, with quartiles, a median, whiskers and outliers, from `box-whisker.html`: `Boxes.Box.ofRuns`, `Boxes.charts`, at `box-whisker/`.
- Show discrete states as labelled bars in rows along a time axis, from `timeline-discrete.html`: `Timeline.Chart`, `Timeline.charts`, at `timeline-discrete/`, with the merged-states chart joining consecutive equal states (`Timeline.merge`, `Timeline.mergedLetters`), and a legend reading each row's state at the cursor (`Browser.rowGroup`, `Browser.rowStates`).
- Mark a data position or range on a zooming chart with a dashed line or shaded band and a label that stay where the data is, from `annotations.html`: `Zoom.Mark`, `Annotations.chart`, at `annotations/`.
- Show the Stacked Series demo, five stacked areas and four stacked bars with a gap and negative values, from uPlot's `stacked-series.html`: `Inkproof.Demos.Stacked.areaChart`, `Stacked.barChart`, with the areas' stroked edges and sample points (`Stacked.areaEdges`) and the bars' outlines and colours (`Stacked.barOutlines`, `Stacked.outline`, `Stacked.barColour`), at `stacked/`; `?seed=<n>` fixes the random bars.
- Show the Line Paths demo, one series drawn linear, as a monotone spline and stepped before or after each point, with a dot at each point (`Layer.dots`), from uPlot's `line-paths.html`: `Inkproof.Demos.LinePaths.charts`, at `line-paths/`.
- Show gradient strokes and fills on line charts, a colour ramp along x or y, blended or changing at once at each stop: `Lines.Gradient`, `Layer.strokeGradient`, `Layer.fillGradient`, a ring outlined in the stroke's gradient at each sample with `Layer.rings`, and the uPlot gradients charts in `Inkproof.Demos.Gradients`, at `gradients/`, whose banded chart has a symmetric logarithmic y axis (`Inkproof.Demos.Banded.chart`, on `Inkproof.Demos.Symlog`, which the arcsinh scales page shares).
- Give a page's charts a legend that reads each series at the cursor and hides it on a click, as uPlot's default legend does, drawing again from retained layers so that a click builds nothing again: `Browser.registerRetained`, `Browser.registerLines`, `Browser.Drawing`, `Pixels.drawing`, `Browser.registerLegend` (builds again per click), `Browser.seriesTraces`, `Browser.accessOf`, `Frame.viewConfig`, on the Annotations, Cursor Bind, Gradients, High Low Bands, Line Paths, Log Scales, Log Scales 2, Missing Data, Path Gap Clip, Points, Stacked, Sync Cursor and Zoom pages.
- Give the Candlestick and Box Whisker charts a legend that reads a group of values at the cursor, as uPlot's does: `Browser.paneGroup`, `Browser.paneFrame`, `Browser.paneScene`.
- Show the series and values of the data point nearest the pointer and a legend with each series at the cursor that hides or shows it, in the spirit of `tooltips-closest.html` and `legend-series.html`: `ZoomPage.mount` with the `tooltip`, `legend` and `focus` attributes (the series away from the pointer fade, as in uPlot), `Zoom.Chart.dimmed`, at `tooltip-legend/`.
- Compare Inkproof with uPlot 1.6.32 column by column, from the macOS job's medians in Safari, WebKit and Chromium: `Inkproof.Demos.BenchResults.charts`, at `bench-results/`.

## Performance

Medians of five runs at device pixel ratio 2, measured by `npm run bench` in `app/` in the macOS job of commit `9e9e4b9` on a Virtual Mac (Apple M5 Max), macOS 15.7.7, Safari 18.6, WebKit 27.2 and Chromium 156.0.8078.4, against uPlot 1.6.32 on the same machine. The charts are at `bench-results/` on the site. Columns: size is the page's JavaScript and WebAssembly in KB, gzipped in brackets; prep is the time to prepare the data; done is the time until the chart is drawn; js, rend, paint, sys are Chromium's main thread time in ms, which Safari and WebKit do not report; heap is the JS heap's peak and final MB, with Inkproof's WebAssembly memory in brackets where uPlot has none; mousemove and toggle are the main thread's time while the pointer moves for ten seconds and while a series is toggled six times, with the 50th and 95th percentile frame intervals in brackets. A figure of `---` was not measured.

Server events, 55,550 points x 3 series:

| browser | lib | size KB (gzip) | done ms | frame p50, p95 ms |
| --- | --- | --- | --- | --- |
| Safari | uPlot | 51.1 (22.1) | 9 | 17, 18 |
| Safari | Inkproof | 1574.6 (374.6) | 443 | 17, 18 |
| WebKit | uPlot | 51.1 (22.1) | 11 | 16, 22 |
| WebKit | Inkproof | 1574.6 (374.6) | 386 | 17, 20 |
| Chromium | uPlot | 51.1 (22.1) | 15 | 50, 100 |
| Chromium | Inkproof | 1574.6 (374.6) | 391 | 66.6, 100 |

10M points, 2,000,000 x 1 series and 40,000 x 50 series:

| browser | lib | size KB (gzip) | prep ms | done ms | frame p50, p95 ms |
| --- | --- | --- | --- | --- | --- |
| Safari | uPlot | 51.1 (22.1) | 49 | 108 | 17, 18 |
| Safari | Inkproof | 1606.8 (382.7) | 1491 | 3990 | 17, 18 |
| WebKit | uPlot | 51.1 (22.1) | 35 | 91 | 16, 22 |
| WebKit | Inkproof | 1606.8 (382.7) | 1376 | 2594 | 17, 21 |
| Chromium | uPlot | 51.1 (22.1) | 55 | 50 | 66.6, 100.1 |
| Chromium | Inkproof | 1606.8 (382.7) | 1224 | 2837 | 66.6, 100.1 |

600 series x 8,000 points:

| browser | lib | size KB (gzip) | prep ms | done ms | frame p50, p95 ms |
| --- | --- | --- | --- | --- | --- |
| Safari | uPlot | 51.1 (22.1) | 33 | 357 | 17, 19 |
| Safari | Inkproof | 1606.5 (382.5) | 1836 | 22987 | 813, 1090 |
| WebKit | uPlot | 51.1 (22.1) | 27 | 257 | 17, 18 |
| WebKit | Inkproof | 1606.5 (382.5) | 1656 | 16416 | 756, 1115 |
| Chromium | uPlot | 51.1 (22.1) | 82 | 121 | 66.6, 100 |
| Chromium | Inkproof | 1606.5 (382.5) | 1542 | 17353 | 466.7, 716.6 |

Chromium's main thread and memory, in ms and MB (Inkproof's WebAssembly memory in brackets):

| benchmark | lib | load | mousemove | toggle | heap peak, final |
| --- | --- | --- | --- | --- | --- |
| server events | uPlot | 57 | 291 | 54 | 15, 3 |
| server events | Inkproof | 934 | 2478 | 2013 | 2, 2 (154.1) |
| 10M | uPlot | 236 | 338 | 128 | 66, 42 |
| 10M | Inkproof | 7391 | 1869 | 22 | 2, 2 (449.8) |
| 600 series | uPlot | 274 | 3229 | 120 | 52, 50 |
| 600 series | Inkproof | 19531 | 10116 | 463 | 3, 2 (1860.6) |

Inkproof's page ships its own WebAssembly, so it is larger and is slower to its first draw than uPlot's; its memory is in WebAssembly where uPlot's is in the JS heap. The medians are the JSON that `npm run bench` writes to `app/bench-results/results.json`, which the macOS job's log carries in its `Results JSON` line.

## Build and run

Needs git, Node 24 and [elan](https://github.com/leanprover/elan). From the repository root, `scripts/build-site.sh` builds the whole site into `_site/`; serve that directory under `/inkproof-demos/` to see it as GitHub Pages does. `lake test` runs the native tests and the browser tests in headless Chromium.

## Credits

`app/bench-baseline.json` holds Inkproof's macOS medians per browser, benchmark title and column, with the timed columns (`done`, `load`, `move`, `toggle`) as ratios to the time the same browser takes for a fixed calibration workload in the same run, so a faster or slower runner does not move them; `npm run bench` on a Mac fails when a listed column is over 10% worse, and a column left out is not gated. A baseline changes only in a pull request that says why.

The benchmark page draws uPlot's `bench/data.json` (MIT, `app/web/public/bench/LICENSE-uPlot`), prepared as its `bench/uPlot.html` does, and runs beside an adapted copy of that page against uplot 1.6.32 from npm. The 10M page generates its data as uPlot's `bench/uPlot-10M.html` does (MIT), with a seeded generator in place of `Math.random`, and runs beside an adapted copy of that page. The 600-series page does the same for `bench/uPlot-600-series.html`.

The demos recreate pages of [uPlot](https://github.com/leeoniya/uPlot) by Leon Sorokin (MIT license). Server events recreates the shape of uPlot's `bench/uPlot.html` data (three series over 55,550 samples) with generated values; uPlot has no demo of reduction accuracy. The Sparklines stock records are uPlot's `demos/data/*.csv`, the Multi-Bars library figures its `bench/results.json`, and the skew normal draw, from lean-random-sampling, follows its `demos/lib/rand.js`. The zoom pages draw uPlot's wheel and touch zoom data (seven points, two series) and a fixed hash for the variations page, whose points uPlot draws at random; uPlot 1.6.32 has no zoom-reset-range page, so that one is the wheel zoom chart with a reset button. A plain drag pans, where uPlot's variations page zooms to the dragged box; the box is a shift-drag. The sync-cursor page also links the x range, which uPlot's does not; cursor-bind has no counterpart of uPlot's Ctrl-drag annotation; zoom-fetch fetches from a generated data file (`lake exe demo-data`) where uPlot swaps in four fixed points; zoom-ranger draws generated data, and both charts show the same series. The candlestick page draws uPlot's gold prices (`demos/candlestick-ohlc.html`) with a fixed hash for the volumes it draws at random, widens the one day whose close exceeds its high, and has no tooltip or column highlight. The box-whisker page draws the timings of uPlot's `demos/data/results.json` (MIT), with the same quartiles, whiskers and outliers; its labels turn only as far as Inkproof's axes turn them. The timeline page recreates the four charts of uPlot's page, with times and states from a fixed hash where it draws them at random, and no hover highlight. The annotations page draws its notes at the data positions of the originals over a fixed hash of values, and its zoom is Inkproof's wheel and drag zoom where uPlot's has none.

The timezones-dst page draws uPlot's hourly 2019 data in the same twelve charts, with each zone's offsets from Axis's `posixZone` over a POSIX rule string, where uPlot reads the browser's zone database; its ticks sit at the zone's local clock intervals, and its cursors are not synchronised. The months page labels ticks with month names only, and plots the original's random levels from a seed. The arcsinh-scales page recreates the original's y axis and threshold slider, with ticks at the powers of ten either side of zero. uPlot 1.6.32 has no log-time-axis page, so there is none here. The custom-scales page generates the three curves from a Weibull fit and its delta-method bounds, fitted to uPlot's data, and takes the observed points from it; its Weibull axis drops the labels that would overlap.
