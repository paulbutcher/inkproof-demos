/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos.Pages.Bench

/-- The benchmark page's own program, so that its size is that of one chart and not of every demo. -/
def main : IO Unit := Page.Bench.run
