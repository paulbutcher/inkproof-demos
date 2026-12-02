/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.

The series are generated as uPlot's bench/uPlot-10M.html generates its
(uPlot, Copyright (c) 2022 Leon Sorokin, MIT license): a sine wave plus steps that change every 100, 1000
and 10000 samples, a spike every 50000 and noise, here in hundredths with a seeded generator in place of
`Math.random`.
-/
import Inkproof.Float.ToNat
import RandomSampling
import Inkproof.Core
import Inkproof.Scene
import Inkproof.Demos.Axes
import Inkproof.Demos.Frame
import Inkproof.Demos.Reduce

namespace Inkproof.Demos.BenchSeries

open Inkproof.Float Inkproof.Core Inkproof.Scene Inkproof.Scale Inkproof.Demos Inkproof.Demos.Reduce

/-- One chart of a benchmark page: `count` series of `points` samples, each `shift` hundredths above the last. -/
structure Spec where
  name : String
  title : String
  points : Nat
  count : Nat
  shift : Nat
  width : Nat
  height : Nat
  seed : Nat

def onePoints : Spec := ⟨"one", "2,000,000 points x 1 series", 2000000, 1, 0, 1920, 400, 1⟩

def fifty : Spec := ⟨"fifty", "40,000 points x 50 series", 40000, 50, 200, 1920, 400, 2⟩

def series600 : Spec := ⟨"series600", "600 Series x 8,000 points", 8000, 600, 100, 1920, 800, 3⟩

def spikeEvery : Nat := 50000

/-- The size of a spike, in hundredths. -/
def spikeSize : Int := 1000

/-- `2 sin (i / 100)` in hundredths. -/
def wave (i : Nat) : Int :=
  Int.ofNat (200 * Float.sin (Float.ofNat i / 100) + 200).round.toNat - 200

theorem wave_eq (i : Nat) : wave i = Int.ofNat (200 * Float.sin (Float.ofNat i / 100) + 200).round.toNat - 200 := rfl

/-- `n` draws in `0..hi`, hundredths of a unit. -/
def levels (seed n hi : Nat) : Array Nat := (RandomSampling.nats (mkStdGen seed) n 0 hi).1

theorem levels_eq (seed n hi : Nat) : levels seed n hi = (RandomSampling.nats (mkStdGen seed) n 0 hi).1 := rfl

theorem levels_size (seed n hi : Nat) : (levels seed n hi).size = n := RandomSampling.nats_size _ _ _ _

def Spec.seedOf (s : Spec) (j k : Nat) : Nat := (s.seed * 100003 + j) * 8 + k

theorem Spec.seedOf_eq (s : Spec) (j k : Nat) : s.seedOf j k = (s.seed * 100003 + j) * 8 + k := rfl

/-- Series `j`: its baseline, the wave, the three steps, the spikes and the noise. -/
def Spec.samples (s : Spec) (j : Nat) : Array Int :=
  let a := levels (s.seedOf j 0) (s.points / 100 + 1) 200
  let b := levels (s.seedOf j 1) (s.points / 1000 + 1) 200
  let c := levels (s.seedOf j 2) (s.points / 10000 + 1) 200
  let noise := levels (s.seedOf j 3) s.points 99
  (Array.range s.points).map fun i =>
    Int.ofNat (s.shift * j) + wave i + Int.ofNat (a.getD (i / 100) 0 + b.getD (i / 1000) 0 + c.getD (i / 10000) 0 + noise.getD i 0) +
      (if i % spikeEvery == 0 then spikeSize else 0)

theorem Spec.samples_eq (s : Spec) (j : Nat) : s.samples j =
    (Array.range s.points).map fun i =>
      Int.ofNat (s.shift * j) + wave i +
        Int.ofNat ((levels (s.seedOf j 0) (s.points / 100 + 1) 200).getD (i / 100) 0 +
          (levels (s.seedOf j 1) (s.points / 1000 + 1) 200).getD (i / 1000) 0 +
          (levels (s.seedOf j 2) (s.points / 10000 + 1) 200).getD (i / 10000) 0 +
          (levels (s.seedOf j 3) s.points 99).getD i 0) +
        (if i % spikeEvery == 0 then spikeSize else 0) := rfl

theorem Spec.samples_size (s : Spec) (j : Nat) : (s.samples j).size = s.points := by
  simp [Spec.samples]

/-- The colour of series `j`, a draw for each channel. -/
def Spec.color (s : Spec) (j : Nat) : Color :=
  let rgb := levels (s.seedOf j 4) 3 255
  ⟨(rgb.getD 0 0).toUInt8, (rgb.getD 1 0).toUInt8, (rgb.getD 2 0).toUInt8, 255⟩

theorem Spec.color_eq (s : Spec) (j : Nat) : s.color j =
    let rgb := levels (s.seedOf j 4) 3 255
    ⟨(rgb.getD 0 0).toUInt8, (rgb.getD 1 0).toUInt8, (rgb.getD 2 0).toUInt8, 255⟩ := rfl

/-- The lowest and highest sample among the columns of every series, in hundredths. -/
def span (exts : Array (Array Extent)) : Int × Int :=
  let es := exts.flatten
  let lows := es.filterMap (·.1.get)
  let highs := es.filterMap (·.2.get)
  (lows.foldl min (lows.getD 0 0), highs.foldl max (highs.getD 0 0))

theorem span_eq (exts : Array (Array Extent)) : span exts =
    let es := exts.flatten
    let lows := es.filterMap (·.1.get)
    let highs := es.filterMap (·.2.get)
    (lows.foldl min (lows.getD 0 0), highs.foldl max (highs.getD 0 0)) := rfl

/-- The plot under the title, whole units covering `span`. -/
def Spec.panel (s : Spec) (sp : Int × Int) : Frame :=
  ⟨60, s.width - 20, 36, s.height - 40, (0, s.points), (Rat.floor ((sp.1 : Rat) / 100), Rat.ceil ((sp.2 : Rat) / 100)), none⟩

theorem Spec.panel_eq (s : Spec) (sp : Int × Int) : s.panel sp =
    ⟨60, s.width - 20, 36, s.height - 40, (0, s.points), (Rat.floor ((sp.1 : Rat) / 100), Rat.ceil ((sp.2 : Rat) / 100)), none⟩ := rfl

/-- The plot's width in device pixels, a column for each. -/
def Spec.columnsFor (s : Spec) (ratio : Rat) : Nat := (((s.width - 80 : Nat) : Rat) * ratio).ceil.toNat

theorem Spec.columnsFor_eq (s : Spec) (ratio : Rat) : s.columnsFor ratio = (((s.width - 80 : Nat) : Rat) * ratio).ceil.toNat := rfl

/-- Column index and value in hundredths to pixels. -/
def projection (f : Frame) (cols : Nat) : Projection Nat Int :=
  .mk (fun c => (Linear.mk 0 (cols : Rat) f.left f.right).map (c : Rat))
    (fun v => (Linear.mk f.ys.1 f.ys.2 f.bottom f.top).map ((v : Rat) / 100))

theorem projection_y (f : Frame) (cols : Nat) (v : Int) :
    (projection f cols).y v = (Linear.mk f.ys.1 f.ys.2 f.bottom f.top).map ((v : Rat) / 100) := rfl

theorem projection_x (f : Frame) (cols : Nat) (c : Nat) :
    (projection f cols).x c = (Linear.mk 0 (cols : Rat) f.left f.right).map (c : Rat) := rfl

/-- Column index and value in hundredths to pixels, as floats. -/
def floatProjection (f : Frame) (cols : Nat) : FloatProjection Nat Int :=
  let p := projection f cols
  let x0 := (p.x 0).toFloat
  let dx := ((p.x cols).toFloat - x0) / cols.toFloat
  let y0 := (p.y 0).toFloat
  let dy := (p.y 100).toFloat - y0
  .mk (fun c => x0 + dx * c.toFloat) (fun v => y0 + dy * v.toFloat / 100)

theorem floatProjection_x (f : Frame) (cols : Nat) (c : Nat) : (floatProjection f cols).x c =
    ((projection f cols).x 0).toFloat +
      ((((projection f cols).x cols).toFloat - ((projection f cols).x 0).toFloat) / cols.toFloat) * c.toFloat := rfl

theorem floatProjection_y (f : Frame) (cols : Nat) (v : Int) : (floatProjection f cols).y v =
    ((projection f cols).y 0).toFloat +
      (((projection f cols).y 100).toFloat - ((projection f cols).y 0).toFloat) * v.toFloat / 100 := rfl

/-- Each series as the envelope of its columns. -/
def Spec.parts (s : Spec) (f : Frame) (cols : Nat) (exts : Array (Array Extent)) : Array DisplayList :=
  exts.zipIdx.map fun (e, j) => compilePackedEnvelopeOfExtents ⟨1, s.color j⟩ (floatProjection f cols) e

theorem Spec.parts_eq (s : Spec) (f : Frame) (cols : Nat) (exts : Array (Array Extent)) : s.parts f cols exts =
    exts.zipIdx.map fun (e, j) => compilePackedEnvelopeOfExtents ⟨1, s.color j⟩ (floatProjection f cols) e := rfl

/-- The extent of each of `cols` columns of every series. Each pyramid is dropped once its columns are cut, so only one is held at a time. -/
def Spec.extents (s : Spec) (data : Array (Array Int)) (cols : Nat) : Array (Array Extent) :=
  data.map fun v => Reduce.columnExtents (Reduce.pyramid v) s.points cols

theorem Spec.extents_eq (s : Spec) (data : Array (Array Int)) (cols : Nat) :
    s.extents data cols = data.map fun v => Reduce.columnExtents (Reduce.pyramid v) s.points cols := rfl

end Inkproof.Demos.BenchSeries
