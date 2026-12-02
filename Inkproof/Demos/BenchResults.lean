/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos.Bars

namespace Inkproof.Demos.BenchResults

open Inkproof.Scene Inkproof.Demos.Bars

/-- One library's medians in one benchmark: the page's download size, the time until it is drawn, the 95th percentile frame
interval while the pointer moves, and, where the browser reports them, the main thread's time loading, moving and toggling. -/
structure Row where
  gzipKB : Rat
  done : Rat
  frameP95 : Rat
  threadMs : Option (Rat × Rat × Rat) := none

/-- Both libraries' medians in one benchmark, in each browser. -/
structure Bench where
  title : String
  browsers : Array (String × Row × Row)

/-- The macOS job's medians of five runs at device pixel ratio 2, uPlot first then Inkproof, on a Virtual Mac (Apple M5 Max),
macOS 15.7.7, Safari 18.6, WebKit 27.2 and Chromium 156.0.8078.4. -/
def benches : Array Bench :=
  #[{ title := "Server events, 55,550 points x 3 series",
      browsers := #[("Safari", ⟨22.1, 9, 18, none⟩, ⟨374.6, 443, 18, none⟩),
                    ("WebKit", ⟨22.1, 11, 22, none⟩, ⟨374.6, 386, 20, none⟩),
                    ("Chromium", ⟨22.1, 15, 100, some (57, 291, 54)⟩, ⟨374.6, 391, 100, some (934, 2478, 2013)⟩)] },
    { title := "10M points: 2,000,000 x 1 series and 40,000 x 50 series",
      browsers := #[("Safari", ⟨22.1, 108, 18, none⟩, ⟨382.7, 3990, 18, none⟩),
                    ("WebKit", ⟨22.1, 91, 22, none⟩, ⟨382.7, 2594, 21, none⟩),
                    ("Chromium", ⟨22.1, 50, 100.1, some (236, 338, 128)⟩, ⟨382.7, 2837, 100.1, some (7391, 1869, 22)⟩)] },
    { title := "600 series x 8,000 points",
      browsers := #[("Safari", ⟨22.1, 357, 19, none⟩, ⟨382.5, 22987, 1090, none⟩),
                    ("WebKit", ⟨22.1, 257, 18, none⟩, ⟨382.5, 16416, 1115, none⟩),
                    ("Chromium", ⟨22.1, 121, 100, some (274, 3229, 120)⟩, ⟨382.5, 17353, 716.6, some (19531, 10116, 463)⟩)] }]

def uplotFill : Color := ⟨85, 138, 181, 255⟩
def inkproofFill : Color := ⟨51, 187, 85, 255⟩

/-- Bars of uPlot's and Inkproof's value in each group, on one scale from zero to the larger. -/
def pair (groups : Array String) (uplot inkproof : Array Rat) : Chart :=
  let range : Rat × Rat := (0, (uplot ++ inkproof).foldl max 0)
  { width := 600, height := 400, groups, axis := range,
    series := #[{ name := "uPlot 1.6.32", fill := uplotFill, values := uplot.map some, range },
                { name := "Inkproof", fill := inkproofFill, values := inkproof.map some, range }] }

theorem pair_groups (groups : Array String) (uplot inkproof : Array Rat) : (pair groups uplot inkproof).groups = groups := rfl

theorem pair_axis (groups : Array String) (uplot inkproof : Array Rat) :
    (pair groups uplot inkproof).axis = (0, (uplot ++ inkproof).foldl max 0) := rfl

/-- The chart of one column of `b`, a bar pair in each browser. -/
def column (b : Bench) (f : Row → Rat) : Chart :=
  pair (b.browsers.map (·.1)) (b.browsers.map (f ·.2.1)) (b.browsers.map (f ·.2.2))

theorem column_eq (b : Bench) (f : Row → Rat) :
    column b f = pair (b.browsers.map (·.1)) (b.browsers.map (f ·.2.1)) (b.browsers.map (f ·.2.2)) := rfl

/-- The main thread's load, mouse move and toggle time, in the first browser that reports them (Chromium). -/
def thread (b : Bench) : Chart :=
  let times (r : Row) : Array Rat := match r.threadMs with
    | some (l, m, t) => #[l, m, t]
    | none => #[]
  let reported := b.browsers.filter fun (_, u, _) => u.threadMs.isSome
  match reported[0]? with
  | some (_, u, i) => pair #["Load", "Mousemove 10s", "Toggle 6x"] (times u) (times i)
  | none => pair #[] #[] #[]

theorem thread_of_some (b : Bench) (n : String) (u i : Row)
    (h : (b.browsers.filter fun (_, u, _) => u.threadMs.isSome)[0]? = some (n, u, i)) :
    thread b = pair #["Load", "Mousemove 10s", "Toggle 6x"]
      (match u.threadMs with | some (l, m, t) => #[l, m, t] | none => #[])
      (match i.threadMs with | some (l, m, t) => #[l, m, t] | none => #[]) := by
  simp [thread, h]

theorem thread_of_none (b : Bench) (h : (b.browsers.filter fun (_, u, _) => u.threadMs.isSome)[0]? = none) :
    thread b = pair #[] #[] #[] := by
  simp [thread, h]

/-- The charts of the page in order, each with the name its element asks for. -/
def charts : List (String × Chart) :=
  benches.toList.zipIdx.flatMap fun (b, i) =>
    [(s!"size-{i}", column b (·.gzipKB)), (s!"done-{i}", column b (·.done)),
     (s!"frames-{i}", column b (·.frameP95)), (s!"thread-{i}", thread b)]

theorem charts_length : charts.length = 12 := by decide

end Inkproof.Demos.BenchResults
