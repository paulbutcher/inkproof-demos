/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Float.ToNat
import Inkproof.Core
import Inkproof.Scene
import Inkproof.Scale
import Inkproof.Demos.Bars
import Inkproof.Demos.Data
import Inkproof.Demos.Frame
import Inkproof.Demos.Latency

namespace Inkproof.Demos.LatencyHistogram

open Inkproof.Float Inkproof.Core Inkproof.Scene Inkproof.Scale Inkproof.Demos

/-- Latencies are counted in buckets this wide, in milliseconds. -/
def bucket : Nat := 5

/-- No latency is recorded below this, in milliseconds. -/
def floor : Int := 5

/-- `n` columns of between 200 and 500 latencies each, in whole milliseconds and none below `floor`. Marked, and taking `n`, so that the compiler does not evaluate a call at program start-up: only this page pays for the draws. -/
@[never_extract] def columns (n : Nat) : Array (Array Int) :=
  (List.range n).toArray.map fun i =>
    let m := (Data.ints (1000 + i) 1 200 500)[0]?.getD 200
    (Latency.draws (2000 + i) m 30 30 3).map fun v => max floor (Int.ofNat v.floor.toNat)

theorem columns_eq (n : Nat) : columns n =
    (List.range n).toArray.map fun i =>
      let m := (Data.ints (1000 + i) 1 200 500)[0]?.getD 200
      (Latency.draws (2000 + i) m 30 30 3).map fun v => max floor (Int.ofNat v.floor.toNat) := rfl

/-- Every latency, over every one of `n` columns. -/
@[never_extract] def samples (n : Nat) : Array Int := (columns n).flatten

theorem samples_eq (n : Nat) : samples n = (columns n).flatten := rfl

/-- The lower edge of the bucket `size` wide, its edges at multiples of `size` past `offset`, that holds `v`. -/
def edge (size : Nat) (offset v : Int) : Int := (v - offset) / size * size + offset

theorem edge_eq (size : Nat) (offset v : Int) : edge size offset v = (v - offset) / size * size + offset := rfl

/-- The lowest and the highest edge of the buckets that hold the latencies. -/
def span (ls : Array Int) (size : Nat := bucket) (offset : Int := 0) : Int × Int :=
  let lo := ls.foldl min (ls.getD 0 0)
  let hi := ls.foldl max (ls.getD 0 0)
  (edge size offset lo, edge size offset hi + size)

theorem span_eq (ls : Array Int) (size : Nat) (offset : Int) : span ls size offset =
    (edge size offset (ls.foldl min (ls.getD 0 0)), edge size offset (ls.foldl max (ls.getD 0 0)) + size) := rfl

/-- The number of buckets between the edges of `span`. -/
def buckets (ls : Array Int) (size : Nat := bucket) (offset : Int := 0) : Nat := max 1 (((span ls size offset).2 - (span ls size offset).1).toNat / size)

theorem buckets_eq (ls : Array Int) (size : Nat) (offset : Int) : buckets ls size offset = max 1 (((span ls size offset).2 - (span ls size offset).1).toNat / size) := rfl

theorem buckets_pos (ls : Array Int) (size : Nat) (offset : Int) : 0 < buckets ls size offset := Nat.lt_of_lt_of_le Nat.one_pos (Nat.le_max_left ..)

/-- The bucket each latency falls in. -/
def binning (ls : Array Int) (size : Nat := bucket) (offset : Int := 0) : Binning Int :=
  Binning.ofInt (span ls size offset).1 (span ls size offset).2 (buckets ls size offset) (buckets_pos ls size offset)

theorem binning_eq (ls : Array Int) (size : Nat) (offset : Int) : binning ls size offset =
    Binning.ofInt (span ls size offset).1 (span ls size offset).2 (buckets ls size offset) (buckets_pos ls size offset) := rfl

/-- How many latencies each bucket holds, from the lowest. -/
def counts (ls : Array Int) (size : Nat := bucket) (offset : Int := 0) : Array Nat :=
  let b := binning ls size offset
  (ls.foldl (fun acc x => acc.modify (b.col x) (Aggregate.merge · ⟨1⟩))
    (Array.replicate (buckets ls size offset) Aggregate.empty)).map Count.get

theorem counts_eq (ls : Array Int) (size : Nat) (offset : Int) : counts ls size offset =
    let b := binning ls size offset
    (ls.foldl (fun acc x => acc.modify (b.col x) (Aggregate.merge · ⟨1⟩))
      (Array.replicate (buckets ls size offset) Aggregate.empty)).map Count.get := rfl

theorem counts_size (ls : Array Int) (size : Nat) (offset : Int) : (counts ls size offset).size = buckets ls size offset := by
  have h : ∀ (l : List Int) (a : Array Count),
      (l.foldl (fun acc x => acc.modify ((binning ls size offset).col x) (Aggregate.merge · ⟨1⟩)) a).size = a.size := by
    intro l
    induction l with
    | nil => intro a; rfl
    | cons x l ih => intro a; simp [List.foldl_cons, ih]
  unfold counts
  rw [Array.size_map, ← Array.foldl_toList, h]
  simp

/-- The chart's frame, 1800 by 600: latencies across and counts up. -/
def frame (ls : Array Int) (size : Nat := bucket) (offset : Int := 0) : Frame :=
  .sized 1800 600 (((span ls size offset).1 : Rat), ((span ls size offset).2 : Rat)) (0, (((counts ls size offset).foldl max 0 : Nat) : Rat) * 21 / 20)

theorem frame_eq (ls : Array Int) (size : Nat) (offset : Int) : frame ls size offset =
    .sized 1800 600 (((span ls size offset).1 : Rat), ((span ls size offset).2 : Rat)) (0, (((counts ls size offset).foldl max 0 : Nat) : Rat) * 21 / 20) := rfl

/-- The middle of each bucket, with its lower edge, its upper edge and its count. -/
def rows (ls : Array Int) (size : Nat := bucket) (offset : Int := 0) : Array (Rat × Array Rat) :=
  (counts ls size offset).zipIdx.map fun (n, i) =>
    let lo : Rat := ((span ls size offset).1 : Rat) + i * size
    (lo + (size : Rat) / 2, #[lo, lo + size, (n : Rat)])

theorem rows_eq (ls : Array Int) (size : Nat) (offset : Int) : rows ls size offset = (counts ls size offset).zipIdx.map fun (n, i) =>
    let lo : Rat := ((span ls size offset).1 : Rat) + i * size
    (lo + (size : Rat) / 2, #[lo, lo + size, (n : Rat)]) := rfl

/-- A bar over each bucket, inset by `gap` pixels between neighbours, with a red outline `stroke` wide. -/
def chart (ls : Array Int) (gap stroke : Rat) (f : Frame) (measure : String → Float × Float) (size : Nat := bucket) (offset : Int := 0) : DisplayList :=
  let p := projection f
  axisDisplay f measure ++ DisplayList.clip (plot f) ((counts ls size offset).zipIdx.flatMap fun (n, i) =>
    let x : Rat := ((span ls size offset).1 : Rat) + i * size
    Bars.Bar.commands ⟨⟨p.x x + gap / 2, p.y 0, p.x (x + size) - gap / 2, p.y n⟩, ⟨255, 153, 153, 255⟩, none, true, some ⟨255, 0, 0, 255⟩, stroke, none⟩)

theorem chart_eq (ls : Array Int) (gap stroke : Rat) (f : Frame) (measure : String → Float × Float) (size : Nat) (offset : Int) :
    chart ls gap stroke f measure size offset =
      axisDisplay f measure ++ DisplayList.clip (plot f) ((counts ls size offset).zipIdx.flatMap fun (n, i) =>
        let x : Rat := ((span ls size offset).1 : Rat) + i * size
        Bars.Bar.commands ⟨⟨(projection f).x x + gap / 2, (projection f).y 0, (projection f).x (x + size) - gap / 2, (projection f).y n⟩, ⟨255, 153, 153, 255⟩, none, true, some ⟨255, 0, 0, 255⟩, stroke, none⟩) := rfl

end Inkproof.Demos.LatencyHistogram
