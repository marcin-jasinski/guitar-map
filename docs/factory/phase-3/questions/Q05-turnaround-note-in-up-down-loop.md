---
id: Q05
status: decided
decision: D05
impact: low
blocks: [W06]
---
## Question
When ↑↓ (up and back down) loops, is the lowest note played once or twice where one lap meets the next?
## Context
`play()` in `src/App.svelte` builds `[...run, ...run.slice(0, -1).reverse()]`: the top note sounds once, and
the run ends on its first note. Repeated as it is, the last note of a lap and the first note of the next are
the same, so it sounds twice in a row. A one-octave major scale has 15 notes that way, or 14 without the
repeat. The brief only says that notes are eighths and that there is a loop toggle.
## Known options
- A: Once: a lap that will be followed by another leaves out its last note; the final lap still ends on it.
- B: Twice: every lap is the same full run, the simplest change.
## Constraints
- With loop off the run stays as today and ends on the first note.
- Loop can be switched during a lap, so the end of the lap must be decided in time.
- Even eighths, with no gap between laps. A run of one note must still work.
- An upward run without ↑↓ is not affected.
