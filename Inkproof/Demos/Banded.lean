/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Axis
import Inkproof.Float
import Inkproof.Scene
import Inkproof.Scale
import Inkproof.Demos.Axes
import Inkproof.Demos.Frame
import Inkproof.Demos.Gradients

namespace Inkproof.Demos.Banded

open Inkproof.Axis Inkproof.Scene Inkproof.Scale Inkproof.Demos

/-- The banded chart of the gradients page, on a symmetric logarithmic y axis from -100 to 100. -/
def chart : Lines.Chart :=
  { Gradients.banded with left := { range := (-100, 100) } }

theorem chart_left : chart.left = { range := (-100, 100) } := rfl

/-- The threshold within which the y axis is linear. -/
def threshold : Float := 1

/-- Data to pixels along the y axis. -/
def yScale (c : Lines.Chart) : Asinh Float :=
  ⟨Rat.toFloat c.left.range.1, Rat.toFloat c.left.range.2, Rat.toFloat c.frame.bottom, Rat.toFloat c.frame.top, threshold⟩

def yPixel (c : Lines.Chart) : Float → Float := Asinh.map Float.asinh (yScale c)

theorem yPixel_eq (c : Lines.Chart) : yPixel c = Asinh.map Float.asinh (yScale c) := rfl

/-- Ticks at the powers of ten from the threshold up to the range's end, either side of zero, and at zero. -/
def yTicks : List Float :=
  let decades := logTicks threshold (Rat.toFloat chart.left.range.2) Axes.spec.target
  decades.reverse.map (- ·) ++ [0] ++ decades

theorem yTicks_eq : yTicks =
    (logTicks threshold (Rat.toFloat chart.left.range.2) Axes.spec.target).reverse.map (- ·) ++ [0] ++
      logTicks threshold (Rat.toFloat chart.left.range.2) Axes.spec.target := rfl

/-- Each tick written alone, with only the digits it needs. -/
def yLabels : List String := yTicks.map fun t => (tickLabels Axes.spec.locale [t]).headD ""

theorem yLabels_eq : yLabels = yTicks.map fun t => (tickLabels Axes.spec.locale [t]).headD "" := rfl

def labelTexts : List String := chart.xLabels ++ yLabels

theorem labelTexts_eq : labelTexts = chart.xLabels ++ yLabels := rfl

def axes (c : Lines.Chart) (measure : String → Float × Float) : List AxisDrawing :=
  [c.xAxis measure,
   compilePixelAxis .left (plot c.frame) c.style measure Axes.spec.labelGap (yTicks.map (yPixel c)) yLabels]

theorem axes_eq (c : Lines.Chart) (measure : String → Float × Float) : axes c measure =
    [c.xAxis measure,
     compilePixelAxis .left (plot c.frame) c.style measure Axes.spec.labelGap (yTicks.map (yPixel c)) yLabels] := rfl

/-- Data to pixels: the y axis is the symmetric logarithmic scale. -/
def projection (c : Lines.Chart) : Projection Rat Rat :=
  ⟨c.xScale.map, Inkproof.Float.Float.onRat (yPixel c)⟩

theorem projection_y (c : Lines.Chart) (v : Rat) : (projection c).y v = Inkproof.Float.Float.onRat (yPixel c) v := rfl

/-- The layer's stroke, shaded by the bands, and a ring at each point outlined in the same shading. -/
def layerDisplay (c : Lines.Chart) (l : Lines.Layer) : DisplayList :=
  compileLine ⟨⟨1, l.strokeShading (projection c)⟩, l.halfWidth, false, l.dash, l.join⟩ (projection c) l.segments ++
  (match l.rings with
    | some r => l.data.points.flatMap fun (x, v) =>
      match v with
      | some y => compileRing ⟨1, l.strokeShading (projection c), c.background, r, 1⟩ ⟨(projection c).x x, (projection c).y y⟩
      | none => #[]
    | none => #[])

theorem layerDisplay_eq (c : Lines.Chart) (l : Lines.Layer) : layerDisplay c l =
    compileLine ⟨⟨1, l.strokeShading (projection c)⟩, l.halfWidth, false, l.dash, l.join⟩ (projection c) l.segments ++
    (match l.rings with
      | some r => l.data.points.flatMap fun (x, v) =>
        match v with
        | some y => compileRing ⟨1, l.strokeShading (projection c), c.background, r, 1⟩ ⟨(projection c).x x, (projection c).y y⟩
        | none => #[]
      | none => #[]) := rfl

end Inkproof.Demos.Banded
