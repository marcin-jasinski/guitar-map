---
id: Q03
status: decided
decision: D03
impact: low
blocks: [W05]
---
## Question
When *Click* or *Chords* is switched while a progression plays, does it take effect at once or from the next lap?
## Context
The brief: "Changes to chords, tempo or voicing apply from the next lap." It does not name the toggles. A lap
can be long: 12 bars at 60 BPM take 48 s, so waiting for the next lap could look broken. Without ⟳ there is
no next lap at all. *Count-in* is not affected: it counts for the first lap only, so it is read at Play.
## Known options
- A: At once, from the next beat or strum: the toggle is read when each event fires.
- B: From the next lap, like all other changes: one rule for everything.
## Constraints
- Chords, tempo, meter, beats and voicing apply from the next lap (brief). ⟳ is read at the end of the lap.
- `planLap` takes `{ chords, bpm, beatsPerBar, countIn }`, without the toggles.
