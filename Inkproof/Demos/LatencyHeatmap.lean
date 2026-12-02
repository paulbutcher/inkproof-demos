/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Float.ToNat
import Inkproof.Scene
import Inkproof.Scale
import Inkproof.Demos.Lines
import Inkproof.Demos.Axes
import Inkproof.Demos.Frame
import Inkproof.Demos.Latency
import Inkproof.Demos.Data

namespace Inkproof.Demos.LatencyHeatmap

open Inkproof.Float Inkproof.Core Inkproof.Scene Inkproof.Scale Inkproof.Demos Inkproof.Demos.Lines

/-- The Unix time of the first column, in seconds. -/
def start : Nat := 1642711320

/-- `n` columns, one a second, of between 200 and 500 latencies each, in tenths of a millisecond, none below 5 ms. Marked, and taking `n`, so that the compiler does not evaluate a call at program start-up: only this page pays for the draws. -/
@[never_extract] def columns (n : Nat) : Array (Array Nat) :=
  (List.range n).toArray.map fun i =>
    let m := (Data.ints (3000 + i) 1 200 500)[0]?.getD 200
    ((Latency.draws (4000 + i) m 30 30 3).map fun v => max 50 (v * 10).floor.toNat).qsort (· < ·)

theorem columns_eq (n : Nat) : columns n =
    (List.range n).toArray.map fun i =>
      let m := (Data.ints (3000 + i) 1 200 500)[0]?.getD 200
      ((Latency.draws (4000 + i) m 30 30 3).map fun v => max 50 (v * 10).floor.toNat).qsort (· < ·) := rfl

/-- The lowest and the highest latency in any column, in milliseconds, rounded outwards. -/
def yBounds (cols : Array (Array Nat)) : Nat × Nat :=
  let all := cols.flatten
  (all.foldl min (all.getD 0 0) / 10, (all.foldl max 0 + 9) / 10)

theorem yBounds_eq (cols : Array (Array Nat)) : yBounds cols =
    ((cols.flatten.foldl min (cols.flatten.getD 0 0)) / 10, ((cols.flatten.foldl max 0) + 9) / 10) := rfl

/-- The frame of both charts: seconds across, latencies up. -/
def chart (cols : Array (Array Nat)) : Lines.Chart :=
  { name := "latency-heatmap", width := 1800, height := 600,
    xs := ((start : Rat), ((start + cols.size - 1 : Nat) : Rat)), time := true, timeStyle := some Axes.twelveHour,
    left := { range := autoRange (1 / 10) ((yBounds cols).1 : Rat) ((yBounds cols).2 : Rat) }, layers := [] }

theorem chart_eq (cols : Array (Array Nat)) : chart cols =
    { name := "latency-heatmap", width := 1800, height := 600,
      xs := ((start : Rat), ((start + cols.size - 1 : Nat) : Rat)), time := true, timeStyle := some Axes.twelveHour,
      left := { range := autoRange (1 / 10) ((yBounds cols).1 : Rat) ((yBounds cols).2 : Rat) }, layers := [] } := rfl

/-- How many seconds and how many milliseconds one pixel spans. -/
def secondsPerPixel (c : Lines.Chart) : Rat := (c.xs.2 - c.xs.1) / (c.frame.right - c.frame.left)
def millisPerPixel (c : Lines.Chart) : Rat := (c.left.range.2 - c.left.range.1) / (c.frame.bottom - c.frame.top)

theorem secondsPerPixel_eq (c : Lines.Chart) : secondsPerPixel c = (c.xs.2 - c.xs.1) / (c.frame.right - c.frame.left) := rfl

theorem millisPerPixel_eq (c : Lines.Chart) : millisPerPixel c =
    (c.left.range.2 - c.left.range.1) / (c.frame.bottom - c.frame.top) := rfl

/-- The cell of a column's latency band `[lo, hi)` in milliseconds: ten pixels wide, from four pixels left of the column's second. -/
def cell {α : Type} (c : Lines.Chart) (column : Nat) (lo hi : Rat) (value : α) : Cell Rat Rat α :=
  let t : Rat := ((start + column : Nat) : Rat)
  ⟨t - 4 * secondsPerPixel c, t + 6 * secondsPerPixel c, lo, hi, some value⟩

theorem cell_eq {α : Type} (c : Lines.Chart) (column : Nat) (lo hi : Rat) (value : α) : cell c column lo hi value =
    ⟨((start + column : Nat) : Rat) - 4 * secondsPerPixel c, ((start + column : Nat) : Rat) + 6 * secondsPerPixel c, lo, hi, some value⟩ := rfl

/-- One cell, a pixel tall, for every latency. -/
def sampleCells (c : Lines.Chart) (cols : Array (Array Nat)) : Array (Cell Rat Rat Unit) :=
  cols.zipIdx.flatMap fun (col, i) =>
    col.map fun (v : Nat) => cell c i ((v : Rat) / 10) ((v : Rat) / 10 + millisPerPixel c) ()

theorem sampleCells_eq (c : Lines.Chart) (cols : Array (Array Nat)) : sampleCells c cols =
    cols.zipIdx.flatMap fun (col, i) => col.map fun (v : Nat) => cell c i ((v : Rat) / 10) ((v : Rat) / 10 + millisPerPixel c) () := rfl

/-- Latencies are counted in buckets this wide, in milliseconds. -/
def bucket : Nat := 5

/-- The buckets of a sorted column that hold latencies, from the lowest, each with its count. -/
def bucketCounts (col : Array Nat) : Array (Nat × Nat) :=
  col.foldl (fun (acc : Array (Nat × Nat)) v =>
    let b := v / (10 * bucket)
    match acc.back? with
    | some (b', n) => if b' == b then acc.pop.push (b, n + 1) else acc.push (b, 1)
    | none => #[(b, 1)]) #[]

theorem bucketCounts_eq (col : Array Nat) : bucketCounts col =
    col.foldl (fun (acc : Array (Nat × Nat)) v =>
      let b := v / (10 * bucket)
      match acc.back? with
      | some (b', n) => if b' == b then acc.pop.push (b, n + 1) else acc.push (b, 1)
      | none => #[(b, 1)]) #[] := rfl

/-- The cells of the buckets that hold latencies, valued by their count and the largest count in their column. -/
def bucketCells (c : Lines.Chart) (cols : Array (Array Nat)) : Array (Cell Rat Rat (Nat × Nat)) :=
  cols.zipIdx.flatMap fun (col, i) =>
    let counts := bucketCounts col
    let most := counts.foldl (fun m (_, n) => max m n) 1
    counts.map fun (b, n) => cell c i ((b * bucket : Nat) : Rat) (((b + 1) * bucket : Nat) : Rat) (n, most)

theorem bucketCells_eq (c : Lines.Chart) (cols : Array (Array Nat)) : bucketCells c cols =
    cols.zipIdx.flatMap fun (col, i) =>
      let counts := bucketCounts col
      let most := counts.foldl (fun m (_, n) => max m n) 1
      counts.map fun (b, n) => cell c i ((b * bucket : Nat) : Rat) (((b + 1) * bucket : Nat) : Rat) (n, most) := rfl

/-- The second of each column. -/
def seconds (cols : Array (Array Nat)) : Array Rat := (Array.range cols.size).map fun i => ((start + i : Nat) : Rat)

theorem seconds_eq (cols : Array (Array Nat)) : seconds cols = (Array.range cols.size).map fun i => ((start + i : Nat) : Rat) := rfl

/-- What the legend reads of each column of latencies: how many there are, the lowest and the highest in milliseconds. -/
def sampleRows (cols : Array (Array Nat)) : Array (Array Rat) :=
  cols.map fun col => #[(col.size : Rat), ((col.getD 0 0 : Nat) : Rat) / 10, ((col.back?.getD 0 : Nat) : Rat) / 10]

theorem sampleRows_eq (cols : Array (Array Nat)) : sampleRows cols =
    cols.map fun col => #[(col.size : Rat), ((col.getD 0 0 : Nat) : Rat) / 10, ((col.back?.getD 0 : Nat) : Rat) / 10] := rfl

/-- What the legend reads of each column of buckets: how many hold latencies, the lower edge of the fullest in milliseconds, and its count. -/
def bucketRows (cols : Array (Array Nat)) : Array (Array Rat) :=
  cols.map fun col =>
    let counts := bucketCounts col
    let top := counts.foldl (fun (m : Nat × Nat) c => if c.2 > m.2 then c else m) (0, 0)
    #[(counts.size : Rat), ((top.1 * bucket : Nat) : Rat), (top.2 : Rat)]

theorem bucketRows_eq (cols : Array (Array Nat)) : bucketRows cols =
    cols.map fun col =>
      let counts := bucketCounts col
      let top := counts.foldl (fun (m : Nat × Nat) c => if c.2 > m.2 then c else m) (0, 0)
      #[(counts.size : Rat), ((top.1 * bucket : Nat) : Rat), (top.2 : Rat)] := rfl

/-- Translucent red, so that overlapping latencies darken. -/
def sampleColor : Color := ⟨255, 0, 0, 102⟩

/-- Hue runs from cyan, for a column's rarest latencies, to red, for its most common. -/
def countColor (c : Nat × Nat) : Color :=
  Color.ofHsl (180 + 180 * (c.1 : Rat) / c.2) (4 / 5) (1 / 2)

theorem countColor_eq (c : Nat × Nat) : countColor c = Color.ofHsl (180 + 180 * (c.1 : Rat) / c.2) (4 / 5) (1 / 2) := rfl

/-- The axes, then every latency as a small translucent rectangle. -/
def samplesDisplay (c : Lines.Chart) (cells : Array (Cell Rat Rat Unit)) (measure : String → Float × Float) (theme : Option Theme := none) : DisplayList :=
  { c with theme }.display measure ++
    DisplayList.clip (plot c.frame) (compileHeatmap 1 (fun _ => sampleColor) ⟨c.xScale.map, (c.yScale c.left).map⟩ cells)

theorem samplesDisplay_eq (c : Lines.Chart) (cells : Array (Cell Rat Rat Unit)) (measure : String → Float × Float) (theme : Option Theme) : samplesDisplay c cells measure theme =
    { c with theme }.display measure ++
      DisplayList.clip (plot c.frame) (compileHeatmap 1 (fun _ => sampleColor) ⟨c.xScale.map, (c.yScale c.left).map⟩ cells) := rfl

/-- The axes, then a cell for each bucket of each column, coloured by its count. -/
def bucketsDisplay (c : Lines.Chart) (cells : Array (Cell Rat Rat (Nat × Nat))) (measure : String → Float × Float) (theme : Option Theme := none) : DisplayList :=
  { c with theme }.display measure ++
    DisplayList.clip (plot c.frame) (compileHeatmap 1 countColor ⟨c.xScale.map, (c.yScale c.left).map⟩ cells)

theorem bucketsDisplay_eq (c : Lines.Chart) (cells : Array (Cell Rat Rat (Nat × Nat))) (measure : String → Float × Float) (theme : Option Theme) : bucketsDisplay c cells measure theme =
    { c with theme }.display measure ++
      DisplayList.clip (plot c.frame) (compileHeatmap 1 countColor ⟨c.xScale.map, (c.yScale c.left).map⟩ cells) := rfl

end Inkproof.Demos.LatencyHeatmap
