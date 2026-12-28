---
id: D05
question: Q05
status: decided
method: judge
class: local
votes: { pragmatist: A }
vote_changes: {}
models: { pragmatist: sonnet, judge: opus }
tallies: [docs/factory/phase-3/ballots/Q05.r1.tally.md]
adr:
---
## Decision
Use A: the lowest note is played once where two ↑↓ laps meet. A lap followed by another leaves out its
closing note, and the next lap's first note takes that slot. The final lap still ends on its first note.
## Why
- `src/App.svelte:210` already sounds the top note once. Repeating only the bottom one would be uneven, and
  would be heard as a stutter on every lap.
- The brief (TICKET-033) does not cover this, so it is a local choice and easy to reverse.
- It costs little: D04 already needs a callback at the end of the lap. For ↑↓ it runs one note earlier.
- The eighths stay even: the closing note's slot is always filled, by that note or by the next lap's first.
## Rejected
- B: simplest, but repeats the lowest note on every lap.
- C (later laps skip their first note): needs a first-lap flag, and drops a new note if the view has changed.
- D (a longer or padded turnaround): breaks "even eighths, with no gap between laps".
## Dissent
None (one ballot). Risk to watch: for ↑↓ the loop toggle is read when the closing note is due, not after it.
Loop switched on while that last note sounds does not start another lap. This is accepted.
## Implementation notes
This refines D04; where the two differ on the end of an ↑↓ lap, D05 applies.
- `src/lib/audio.svelte.ts`: `playSequence(lap: () => { midis: number[]; gap: number; closes: boolean },
  loop: () => boolean)`. `closes` means the last note only returns to the first. `App.lap()` sets it to
  `upDown` and still returns the full run. Do not detect it by comparing pitches.
- Per lap: `shared = closes && midis.length > 1`; `period = shared ? midis.length - 1 : midis.length`. The
  length guard keeps a one-note run from having a zero-length lap.
- Schedule notes `0..period-1`, and the boundary callback at `lapStart + period * gap` (in D04 this was
  `midis.length * gap`). In the callback:
  - `loop()` is true and the new `midis` is not empty: start the next lap here, at this absolute time;
  - otherwise, if `shared`: trigger the closing note, then set `sequencing = false` one `gap` later;
  - otherwise: set `sequencing = false`, as in D04.
- Trigger the closing note, or the next lap's first note, directly with the callback's `time`. The closing
  note uses the values of the lap that is ending; the next lap's first note uses the new ones.
- `closes` is per lap, so switching ↑↓ during a loop needs nothing extra.
- Stop also cancels the closing note and the final `sequencing = false` event.
- `scheduleSequence` and the existing `audio.test.ts` timings do not change.
- Tests to cover:
  - ↑↓ with loop on: the lowest note sounds once at the boundary, and the spacing across it is even;
  - ↑↓ with loop off, or switched off mid-lap: the run ends on its first note, then the button returns to Play;
  - an upward loop still plays every note of each lap;
  - a one-note run with ↑↓ and loop on repeats once per `gap` and stops when loop is switched off.
  Combine the browser cases with D04's where possible, to keep the suite small.
