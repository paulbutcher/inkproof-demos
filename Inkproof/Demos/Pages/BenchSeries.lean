/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Lasm.JS
import Inkproof.Demos.BenchSeries
import Inkproof.Web.Host.Chart
import Inkproof.Web.Host.Measure
import Inkproof.Demos.Browser
import Inkproof.Web.Access

namespace Page.BenchSeries

open Std.Async Lasm.JS Inkproof.Web.Host Inkproof.Demos Inkproof Inkproof.Demos.BenchSeries

def now : IO Float := do (← (← global).get "performance").callMethod "now" #[] Float

/-- A chart's spec and samples. -/
structure Chart where
  spec : Spec
  samples : Array (Array Int)

/-- The legend's series: the highest sample of each column, in units. -/
def traces (s : Spec) (cols : Nat) (exts : Array (Array Reduce.Extent)) : Array Inkproof.Web.Trace :=
  let xs := (Array.range cols).map fun c => Float.ofNat (Core.Pyramid.columnBound 0 s.points cols c)
  exts.zipIdx.map fun (e, j) =>
    { name := toString (j + 1), color := Browser.cssColor (s.color j), xs,
      ys := e.map fun x => ((x.2.get).map fun v => Float.ofInt v / 100).getD (0 / 0) }

def drawing (c : Chart) (px : Browser.Pixels) : IO (Browser.Drawing) := do
  let s := c.spec
  let cols := s.columnsFor px.ratio
  let exts := s.extents c.samples cols
  let f := { s.panel (span exts) with theme := px.theme }
  let measure ← measurer Browser.font (texts f ++ #[s.title])
  let axes := Inkproof.Demos.axes f measure
  let title : Label := { text := s.title, x := Float.ofNat (s.width / 2) - (measure s.title).1 / 2, y := 24, font := "bold 14px sans-serif" }
  let all := traces s cols exts
  pure { base := axes.foldl (· ++ ·.display) #[], parts := Browser.Part.indexed (s.parts f cols exts),
         labels := Browser.tickLabels axes ++ #[title],
         access := fun off => Browser.accessOf s.title f (all.mapIdx fun j t => { t with hidden := off.getD j false }) }

/-- Generates the charts' data, then defines the chart element and notes in `window.benchPrep` the milliseconds that took and in `window.benchDone` those from there to every chart's first frame. Each of `redraws`, a delay in milliseconds and a chart, makes the chart's columns again from its samples after the delay and notes the milliseconds to its next frame in `window.benchRedraw`. -/
def run (specs : List Spec) (redraws : List (Nat × String)) : IO Unit := do
  discard <| Std.Async.Async.toIO (try do
    let win ← global
    let t0 ← now
    let charts : List Chart ← specs.mapM fun s => do
      pure { spec := s, samples := (Array.range s.count).map s.samples }
    if charts.any (·.samples.any (·.isEmpty)) then log .warn "a series has no samples" []
    win.set "benchPrep" (toJS ((← now) - t0))
    let start ← now
    let drawn ← IO.mkRef (#[] : Array String)
    let timing ← IO.mkRef (#[] : Array (String × Float))
    let times ← IO.mkRef (#[] : Array Float)
    let onDraw ← Function.ofSyncFn fun args => do
      if let some (Data.ref event _) := args[0]? then
        let src ← (← event.get "target" Value).callMethod "getAttribute" #[toJS "src"] String
        if !(← drawn.get).contains src then
          drawn.modify (·.push src)
          if (← drawn.get).size == charts.length then win.set "benchDone" (toJS ((← now) - start))
        if let some (_, since) := (← timing.get).find? (·.1 == src) then
          timing.modify (·.filter (·.1 != src))
          times.modify (·.push ((← now) - since))
          win.set "benchRedraw" (toJS (← times.get))
      return .undefined
    win.callMethod "addEventListener" #[toJS "inkproof-draw", toJS onDraw] Unit
    let redraw ← registerRetainedRedrawable "inkproof-chart" fun src webPx cache => do
      let some c := charts.find? (·.spec.name == src) | throw (IO.userError s!"no chart {src}")
      let px := Browser.Pixels.ofWeb webPx
      px.drawing cache (← drawing c px)
    for (ms, src) in redraws do
      let fire ← Function.ofSyncFn fun _ => do
        let since ← now
        timing.modify (·.push (src, since))
        let el ← (← win.get "document" Value).callMethod "querySelector" #[toJS s!"inkproof-chart[src=\"{src}\"]"] Value
        redraw el
        return .undefined
      win.callMethod "setTimeout" #[toJS fire, toJS ms] Unit
  catch e => log .warn s!"the benchmark page failed: {e}" [])

end Page.BenchSeries
