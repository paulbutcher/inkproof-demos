/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos
import Inkproof.Web.Host.Chart
import Inkproof.Web.Host.Measure
import Inkproof.Demos.Browser
import Inkproof.Web.Access

namespace Page.ServerEvents

open Inkproof.Web.Host Inkproof.Demos Inkproof

def percent (v : Int) : String := s!"{v / 100}.{if v % 100 < 10 then "0" else ""}{v % 100}"

/-- The highest sample of each column, as the legend and cursor read it, in the unit each axis shows; traffic is on the right axis.

No theorem states ys or xs: `Rat.toFloat` and `Float.ofNat` are opaque to the kernel, so only the per-index suffix and scale could be stated, and those are the literals above restated. -/
def extentTraces (exts : List (Array Reduce.Extent)) : Array Inkproof.Web.Trace :=
  let xs := (Array.range ServerEvents.columns).map fun c =>
    Float.ofNat (ServerEvents.start + 60 * Core.Pyramid.columnBound 0 ServerEvents.total ServerEvents.columns c)
  (((ServerEvents.names.zip (ServerEvents.colors.zip exts)).zipIdx).map fun ((name, (color, e)), i) =>
    { name, color := Browser.cssColor color, xs,
      ys := e.map fun x => ((x.2.get).map fun v => Rat.toFloat v / 100).getD (0 / 0),
      suffix := if i == 2 then " MB" else "%", decimals := some 2,
      toLeft := if i == 2 then ⟨100 / 110, 0⟩ else ⟨1, 0⟩ }).toArray

def run : IO Unit :=
  Browser.registerPixels fun _ px => do
    let measure ← measurer Browser.font ServerEvents.labelTexts
    let exts := ServerEvents.series.map fun f => ServerEvents.extents f
    let axes := ServerEvents.axes measure px.theme
    let ticks := Browser.sidedLabels axes
    let css := ["#f00", "#008000", "#00f"]
    let notes := ((ServerEvents.names.zip ServerEvents.series).zip exts).zipIdx.toArray.map fun (((name, f), e), i) =>
      { text := s!"{name}: highest {percent (ServerEvents.highest f)} %, drawn {percent (ServerEvents.drawnHighest e)} %",
        x := 60 + 370 * i.toFloat, y := 24, font := "bold 13px sans-serif", color := css[i]?.getD "#000" : Label }
    pure { commands := px.frameBytes (ServerEvents.chart exts measure px.theme) px.background, labels := ticks ++ notes,
           access := Browser.accessOf "Server events" { ServerEvents.panel with theme := px.theme } (extentTraces exts) }

end Page.ServerEvents
