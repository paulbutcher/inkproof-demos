/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Axis
import Inkproof.Core
import Inkproof.Scene
import Inkproof.Demos.Axes
import Inkproof.Demos.Frame
import Inkproof.Demos.Reduce
import Inkproof.Demos.ServerEvents

namespace Inkproof.Demos.Bench

open Inkproof.Axis Inkproof.Core Inkproof.Scene Inkproof.Scale Inkproof.Demos Inkproof.Demos.Reduce

def round2 (v : Float) : Float := (v * 100).round / 100

theorem round2_eq (v : Float) : round2 v = (v * 100).round / 100 := rfl

def round3 (v : Float) : Float := (v * 1000).round / 1000

theorem round3_eq (v : Float) : round3 v = (v * 1000).round / 1000 := rfl

/-- A value with at most two decimals, in hundredths. Every value of the data has at most two once rounded as above. -/
def hundredths (v : Float) : Int := Int.ofNat (v * 100).round.toUInt64.toNat

theorem hundredths_eq (v : Float) : hundredths v = Int.ofNat (v * 100).round.toUInt64.toNat := rfl

/-- The samples of the data file as the series are drawn: the time of each in seconds, then CPU load, RAM use and traffic in hundredths of their unit. -/
structure Prepared where
  start : Nat := 0
  cpu : Array Int := #[]
  ram : Array Int := #[]
  tcp : Array Int := #[]
  deriving BEq

def Prepared.total (p : Prepared) : Nat := p.cpu.size

theorem Prepared.total_eq (p : Prepared) : p.total = p.cpu.size := rfl

/-- The packed file is its field count, as many field names, then a row of fields for each sample: time in minutes, idle percent, then received, sent, read, written, used and free as the file lists them. CPU is `100 - idle`, RAM the share used of used and free, and TCP Out what was sent. -/
def prepare (packed : Array Float) : Prepared :=
  let fields := (packed.getD 0 0).toUInt64.toNat
  if fields < 7 then {} else
  let rows := (packed.size - (fields + 1)) / fields
  let cell (r k : Nat) : Float := packed.getD (fields + 1 + r * fields + k) 0
  { start := ((cell 0 0) * 60).toUInt64.toNat
    cpu := (Array.range rows).map fun r => hundredths (round3 (100 - cell r 1))
    ram := (Array.range rows).map fun r => hundredths (round2 (100 * cell r 5 / (cell r 5 + cell r 6)))
    tcp := (Array.range rows).map fun r => hundredths (cell r 3) }

theorem prepare_eq (packed : Array Float) : prepare packed =
    (if (packed.getD 0 0).toUInt64.toNat < 7 then {} else
    let fields := (packed.getD 0 0).toUInt64.toNat
    let rows := (packed.size - (fields + 1)) / fields
    let cell (r k : Nat) : Float := packed.getD (fields + 1 + r * fields + k) 0
    { start := ((cell 0 0) * 60).toUInt64.toNat
      cpu := (Array.range rows).map fun r => hundredths (round3 (100 - cell r 1))
      ram := (Array.range rows).map fun r => hundredths (round2 (100 * cell r 5 / (cell r 5 + cell r 6)))
      tcp := (Array.range rows).map fun r => hundredths (cell r 3) }) := rfl

def leftYs : Rat × Rat := (0, 50)

def rightYs : Rat × Rat := (0, 100)

/-- 1920 by 600 CSS pixels: the title above the plot, the time axis below it and the traffic axis on its right. -/
def panel (p : Prepared) : Frame := ⟨60, 1860, 36, 560, (p.start, p.start + 60 * p.total), leftYs, none⟩

theorem panel_eq (p : Prepared) : panel p = ⟨60, 1860, 36, 560, (p.start, p.start + 60 * p.total), leftYs, none⟩ := rfl

/-- The plot's width in device pixels, a column for each. -/
def columnsFor (ratio : Rat) : Nat := (((panel {}).right - (panel {}).left) * ratio).ceil.toNat

theorem columnsFor_eq (ratio : Rat) : columnsFor ratio = (((panel {}).right - (panel {}).left) * ratio).ceil.toNat := rfl

/-- Column index and value in hundredths of the axis's unit to pixels, for a series on the axis over `range`, in `cols` columns. -/
def projectionOn (p : Prepared) (cols : Nat) (range : Rat × Rat) : Projection Nat Int :=
  let f := panel p
  .mk (fun c => (Linear.mk 0 (cols : Rat) f.left f.right).map (c : Rat))
    (fun v => (Linear.mk range.1 range.2 f.bottom f.top).map ((v : Rat) / 100))

theorem projectionOn_x (p : Prepared) (cols : Nat) (range : Rat × Rat) (c : Nat) :
    (projectionOn p cols range).x c = (Linear.mk 0 (cols : Rat) (panel p).left (panel p).right).map (c : Rat) := rfl

theorem projectionOn_y (p : Prepared) (cols : Nat) (range : Rat × Rat) (v : Int) :
    (projectionOn p cols range).y v = (Linear.mk range.1 range.2 (panel p).bottom (panel p).top).map ((v : Rat) / 100) := rfl

def leftTicks : List Float × List String :=
  Axes.spacedTicks (Rat.toFloat leftYs.1) (Rat.toFloat leftYs.2) (panel {}).yExtent Axes.ySpacing "%"

theorem leftTicks_eq : leftTicks =
    Axes.spacedTicks (Rat.toFloat leftYs.1) (Rat.toFloat leftYs.2) (panel {}).yExtent Axes.ySpacing "%" := rfl

def rightTicks : List Float × List String :=
  Axes.spacedTicks (Rat.toFloat rightYs.1) (Rat.toFloat rightYs.2) (panel {}).yExtent Axes.ySpacing " MB"

theorem rightTicks_eq : rightTicks =
    Axes.spacedTicks (Rat.toFloat rightYs.1) (Rat.toFloat rightYs.2) (panel {}).yExtent Axes.ySpacing " MB" := rfl

/-- The time axis, the percentage axis on the left and the traffic axis, without a grid, on the right. -/
def axes (p : Prepared) (measure : String → Float × Float) (theme : Option Theme := none) : List AxisDrawing :=
  let f := { panel p with theme }
  let yScale (r : Rat × Rat) : Linear Float := ⟨Rat.toFloat r.1, Rat.toFloat r.2, Rat.toFloat f.bottom, Rat.toFloat f.top⟩
  [f.spacedTimeAxis Axes.numericDates measure,
   compilePixelAxis .left (plot f) f.style measure Axes.spec.labelGap (leftTicks.1.map (yScale leftYs).map) leftTicks.2,
   compilePixelAxis .right (plot f) { f.style with grid := none } measure Axes.spec.labelGap (rightTicks.1.map (yScale rightYs).map) rightTicks.2]

theorem axes_eq (p : Prepared) (measure : String → Float × Float) (theme : Option Theme) : axes p measure theme =
    let f := { panel p with theme }
    let yScale (r : Rat × Rat) : Linear Float := ⟨Rat.toFloat r.1, Rat.toFloat r.2, Rat.toFloat f.bottom, Rat.toFloat f.top⟩
    [f.spacedTimeAxis Axes.numericDates measure,
     compilePixelAxis .left (plot f) f.style measure Axes.spec.labelGap (leftTicks.1.map (yScale leftYs).map) leftTicks.2,
     compilePixelAxis .right (plot f) { f.style with grid := none } measure Axes.spec.labelGap (rightTicks.1.map (yScale rightYs).map) rightTicks.2] := rfl

def labelTexts (p : Prepared): Array String :=
  ((panel p).spacedTimeTicks Axes.numericDates).2.1.toArray ++ leftTicks.2.toArray ++ rightTicks.2.toArray

theorem labelTexts_eq (p : Prepared) : labelTexts p =
    ((panel p).spacedTimeTicks Axes.numericDates).2.1.toArray ++ leftTicks.2.toArray ++ rightTicks.2.toArray := rfl

/-- The axes, and each series the legend has not hidden as the envelope of its columns, the last on the right axis. -/
def chart (p : Prepared) (cols : Nat) (exts : List (Array Extent)) (off : Array Bool) (measure : String → Float × Float)
    (theme : Option Theme := none) : DisplayList :=
  (axes p measure theme).foldl (· ++ ·.display) #[] ++
  (ServerEvents.colors.zip exts).zipIdx.toArray.flatMap fun ((color, e), i) =>
    if off.getD i false then #[] else
    compileEnvelopeOfExtents ⟨i + 1, color⟩ (projectionOn p cols (if i == 2 then rightYs else leftYs)) e

theorem chart_eq (p : Prepared) (cols : Nat) (exts : List (Array Extent)) (off : Array Bool) (measure : String → Float × Float) (theme : Option Theme) :
    chart p cols exts off measure theme =
    (axes p measure theme).foldl (· ++ ·.display) #[] ++
    (ServerEvents.colors.zip exts).zipIdx.toArray.flatMap fun ((color, e), i) =>
      if off.getD i false then #[] else
      compileEnvelopeOfExtents ⟨i + 1, color⟩ (projectionOn p cols (if i == 2 then rightYs else leftYs)) e := rfl

def extents (p : Prepared) (cols : Nat) : List (Array Extent) :=
  [p.cpu, p.ram, p.tcp].map fun v => columnExtents (pyramid v) p.total cols

theorem extents_eq (p : Prepared) (cols : Nat) : extents p cols =
    [p.cpu, p.ram, p.tcp].map fun v => columnExtents (pyramid v) p.total cols := rfl

end Inkproof.Demos.Bench
