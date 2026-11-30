/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos.Pages.BenchSeries

/-- The 10M page's own program, so that its size is that of its charts and not of every demo. -/
def main : IO Unit := Page.BenchSeries.run [Inkproof.Demos.BenchSeries.onePoints, Inkproof.Demos.BenchSeries.fifty] [(1000, "one"), (2000, "fifty")]
