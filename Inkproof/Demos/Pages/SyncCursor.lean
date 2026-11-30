/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos.Linked
import Inkproof.Demos.ZoomPage

namespace Page.SyncCursor

def run : IO Unit := Inkproof.Demos.ZoomPage.mount (Inkproof.Demos.Linked.syncCharts ++ Inkproof.Demos.Linked.matchCharts)

end Page.SyncCursor
