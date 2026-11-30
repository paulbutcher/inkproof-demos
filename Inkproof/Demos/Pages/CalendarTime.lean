/-
Copyright (c) 2026 Paul Butcher. All rights reserved.
Released under Apache 2.0 license as described in the file LICENSE.
-/
import Inkproof.Demos.Browser
import Inkproof.Demos.CalendarTime

namespace Page.CalendarTime

open Inkproof.Web.Host Inkproof.Demos Inkproof

def scene (px : Browser.Pixels) (spec : CalendarTime.Spec) (off : Array Bool) : IO Scene := do
  let s := { spec with theme := px.theme }
  let measure ← measurer Browser.font s.labelTexts.toArray
  pure { commands := px.frameBytes (s.chart off measure) px.background,
         labels := Browser.tickLabels (s.axes measure),
         access := Browser.accessOf s.name s.frame (Browser.seriesTraces off [(CalendarTime.red, s.data)] (if s.name == "months" then [] else ["2019"])) }

/-- The charts of `timezones-dst` and `months`, by the name a page's chart gives as its source. -/
def run : IO Unit := do
  let dst ← IO.ofExcept CalendarTime.dstSpecs
  let months ← IO.ofExcept (CalendarTime.monthSpec (← Browser.seed))
  let specs := dst ++ [months]
  Browser.registerLegend fun src px off => do
    let some s := specs.find? (·.name == src) | throw (IO.userError s!"no chart {src}")
    scene px s off

end Page.CalendarTime
