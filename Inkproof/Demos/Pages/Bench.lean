/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Lasm.JS
import Lasm.JS.Web.Fetch
import Inkproof.Demos.Bench
import Inkproof.Demos.Reduce
import Inkproof.Demos.ServerEvents
import Inkproof.Web.Host.Chart
import Inkproof.Web.Host.Measure
import Inkproof.Demos.Browser
import Inkproof.Web.Access

namespace Page.Bench

open Std.Async Lasm.JS Inkproof.Web.Host Inkproof.Demos Inkproof

/-- The legend's series: the highest sample of each column, in the unit each axis shows, traffic being on the right axis. -/
def extentTraces (p : Bench.Prepared) (cols : Nat) (exts : List (Array Reduce.Extent)) (off : Array Bool) : Array Inkproof.Web.Trace :=
  let xs := (Array.range cols).map fun c =>
    Float.ofNat (p.start + 60 * Core.Pyramid.columnBound 0 p.total cols c)
  (((ServerEvents.names.zip (ServerEvents.colors.zip exts)).zipIdx).map fun ((name, (color, e)), i) =>
    { name, color := Browser.cssColor color, xs, hidden := off.getD i false,
      ys := e.map fun x => ((x.2.get).map fun v => Rat.toFloat v / 100).getD (0 / 0),
      suffix := if i == 2 then " MB" else "%", decimals := some (if i == 2 then 2 else 1),
      toLeft := if i == 2 then ⟨1 / 2, 0⟩ else ⟨1, 0⟩ }).toArray

def now : IO Float := do (← (← global).get "performance").callMethod "now" #[] Float

/-- Fetches and prepares the data, then defines the chart element and notes in `window.benchDone` the milliseconds from there to the first frame. -/
def run : IO Unit := do
  discard <| Std.Async.Async.toIO (try do
    let response ← Web.fetch (.usvString "data.json")
    let packed ← match ← response.json with
      | .array items => pure (items.map fun | .number n => n | _ => 0)
      | _ => throw (IO.userError "data.json is not an array")
    let p := Bench.prepare packed
    let start ← now
    let win ← global
    let drawn ← Function.ofSyncFn fun _ => do
      if (← win.get "benchDone" Data) matches .undefined then
        win.set "benchDone" (toJS ((← now) - start))
      return .undefined
    win.callMethod "addEventListener" #[toJS "inkproof-draw", toJS drawn] Unit
    Browser.registerLegend fun _ px off => do
      let cols := Bench.columnsFor px.ratio
      let measure ← measurer Browser.font (Bench.labelTexts p ++ #["Server Events"])
      let exts := Bench.extents p cols
      let theme := px.theme
      let title : Label := { text := "Server Events", x := 960 - (measure "Server Events").1 / 2, y := 24, font := "bold 14px sans-serif" }
      pure { commands := px.frameBytes (Bench.chart p cols exts off measure theme) px.background,
             labels := Browser.sidedLabels (Bench.axes p measure theme) ++ #[title],
             access := Browser.accessOf "Server Events" { Bench.panel p with theme } (extentTraces p cols exts off) }
  catch e => log .warn s!"the benchmark page failed: {e}" [])

end Page.Bench
