/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos.Linked
import Inkproof.Demos.ZoomPage

namespace Page.ZoomRangerXY

open Inkproof.Demos

def run : IO Unit := ZoomPage.mount Linked.rangerCharts

end Page.ZoomRangerXY
