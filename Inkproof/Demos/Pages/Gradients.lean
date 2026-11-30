/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos.Browser
import Inkproof.Demos.Banded
import Inkproof.Demos.Gradients

namespace Page.Gradients

open Inkproof.Web Inkproof.Web.Host Inkproof.Demos

/-- The banded chart: its y axis is symmetric logarithmic, so the cursor reads data values through `yScale`. -/
def bandedDrawing (px : Browser.Pixels) : IO Browser.Drawing := do
  let c := { Banded.chart with theme := px.theme }
  let measure ← measurer Browser.font Banded.labelTexts.toArray
  let axes := Banded.axes c measure
  pure { base := axes.foldl (· ++ ·.display) #[], labels := Browser.tickLabels axes
         parts := (c.layers.zipIdx.map fun (l, i) => ⟨Banded.layerDisplay c l, (·.getD i false)⟩).toArray
         access := fun off =>
           { Browser.accessOf c.name c.frame (Browser.seriesTraces off (c.layers.map fun l => (l.color, l.data)) (c.layers.map (·.label))) with
             yScale := .symlog Banded.threshold } }

def run : IO Unit :=
  Browser.registerRetained fun src px cache => do
    let some c := Gradients.charts.find? (·.name == src) | throw (IO.userError s!"no chart {src}")
    px.drawing cache (← if src == Banded.chart.name then bandedDrawing px else Browser.lineDrawing { c with theme := px.theme })

end Page.Gradients
