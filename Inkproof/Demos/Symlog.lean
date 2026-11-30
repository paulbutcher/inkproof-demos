/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Axis
import Inkproof.Scale
import Inkproof.Demos.Axes
import Inkproof.Demos.Frame

namespace Inkproof.Demos.Symlog

open Inkproof.Axis Inkproof.Scale

/-- The arcsinh scale of a frame's y axis, linear within `t` of zero, from data to pixels. -/
def scale (f : Frame) (t : Float) : Asinh Float :=
  ⟨Rat.toFloat f.ys.1, Rat.toFloat f.ys.2, Rat.toFloat f.bottom, Rat.toFloat f.top, t⟩

theorem scale_eq (f : Frame) (t : Float) : scale f t =
    ⟨Rat.toFloat f.ys.1, Rat.toFloat f.ys.2, Rat.toFloat f.bottom, Rat.toFloat f.top, t⟩ := rfl

/-- Data to pixels along the y axis. -/
def pixel (f : Frame) (t : Float) : Float → Float := Asinh.map Float.asinh (scale f t)

theorem pixel_eq (f : Frame) (t : Float) : pixel f t = Asinh.map Float.asinh (scale f t) := rfl

/-- Ticks at the powers of ten from `t` up to `limit`, either side of zero, and at zero. -/
def ticks (t limit : Float) : List Float :=
  let decades := logTicks t limit Axes.spec.target
  decades.reverse.map (- ·) ++ [0] ++ decades

theorem ticks_eq (t limit : Float) : ticks t limit =
    (logTicks t limit Axes.spec.target).reverse.map (- ·) ++ [0] ++ logTicks t limit Axes.spec.target := rfl

/-- Each tick written alone, with only the digits it needs. -/
def labels (t limit : Float) : List String := (ticks t limit).map fun v => (tickLabels Axes.spec.locale [v]).headD ""

theorem labels_eq (t limit : Float) : labels t limit = (ticks t limit).map fun v => (tickLabels Axes.spec.locale [v]).headD "" := rfl

end Inkproof.Demos.Symlog
