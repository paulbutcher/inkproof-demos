/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos
import Inkproof.Web.Host.Chart
import Inkproof.Web.Host.Measure
import Inkproof.Demos.Browser
import Inkproof.Web.Access

namespace Page.Million

open Inkproof.Web.Host Inkproof.Demos Inkproof

/-- The highest and lowest sample of each column, as the legend and cursor read them, at the sample each column starts at. -/
def extentTraces (exts : Array Reduce.Extent) : Array Inkproof.Web.Trace :=
  let xs := (Array.range Million.columns).map fun c => Float.ofNat (Core.Pyramid.columnBound 0 Million.total Million.columns c)
  let ys (v : Reduce.Extent → Option Int) := exts.map fun e => ((v e).map fun i => Rat.toFloat i).getD (0 / 0)
  #[{ name := "Highest", color := Browser.cssColor Million.ink, xs, ys := ys (·.2.get) },
    { name := "Lowest", color := Browser.cssColor Million.ink, xs, ys := ys (·.1.get) }]

theorem extentTraces_names (exts : Array Reduce.Extent) :
    (extentTraces exts).map (·.name) = #["Highest", "Lowest"] := by
  simp [extentTraces]

theorem extentTraces_ys (exts : Array Reduce.Extent) :
    (extentTraces exts).map (·.ys) =
      #[exts.map fun e => ((e.2.get).map fun i => Rat.toFloat i).getD (0 / 0),
        exts.map fun e => ((e.1.get).map fun i => Rat.toFloat i).getD (0 / 0)] := by
  simp [extentTraces]

def run : IO Unit :=
  Browser.registerPixels fun _ px => do
    let numbers := (List.range 12).map (fun (i : Nat) => toString (i * 100000)) ++ (List.range 15).map (fun (i : Nat) => toString ((i : Int) * 100 - 300))
    let measure ← measurer Browser.font numbers.toArray
    let exts := Million.columnExtents (Million.pyramid Million.total)
    let shown := Million.shownCount Million.naiveShown
    let kept := Million.shownCount (Million.inkproofShown exts)
    let n := Million.spikes.size
    let axisLabels (p : Frame) := Browser.tickLabels (axes { p with theme := px.theme } measure)
    let title (p : Frame) (text : String) : Label := { text, x := Rat.toFloat p.left, y := Rat.toFloat p.top - 14, font := "bold 14px sans-serif" }
    let labels := axisLabels Million.naivePanel ++ axisLabels Million.inkproofPanel ++
      #[title Million.naivePanel s!"One sample per column: {shown} of {n} spikes shown, {n - shown} lost",
        title Million.inkproofPanel s!"Inkproof, lowest and highest per column: {kept} of {n} spikes shown, {n - kept} lost"]
    pure { commands := px.frameBytes (Million.naiveChart measure px.theme ++ Million.inkproofChart exts measure px.theme) px.background, labels,
           access := Browser.accessOf "Inkproof" { Million.inkproofPanel with theme := px.theme } (extentTraces exts) }

end Page.Million
