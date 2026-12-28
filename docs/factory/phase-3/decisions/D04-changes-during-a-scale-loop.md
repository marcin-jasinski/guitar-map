---
id: D04
question: Q04
status: decided
method: unanimous
class: local
votes: { pragmatist: A, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-3/ballots/Q04.r1.tally.md]
adr:
---
## Decision
Use A: each lap of a scale or arpeggio loop reads everything again (notes, root, scale, position, selection,
tuning, ↑↓ and BPM), so a change is heard from the next lap. The lap already sounding is not altered.
The loop toggle is read at the end of each lap: off means playback ends there.
## Why
- `docs/USER_GUIDE.md:105`: "Playback follows what's actually drawn". `src/App.svelte:96-97` says the
  drawing must never show one thing and sound another. B and C would break both until Stop.
- The brief's rule for progressions is "from the next lap", and `Progression.svelte` already re-reads its
  chain each lap. The brief does not state this for scales; A extends it, giving one rule for every loop.
- A costs little more than B: both need a callback at the end of the lap.
- Half-made states do not leak: a drag sets `selection` only on pointer up, and BPM is committed on change.
## Rejected
- B: tempo would follow the controls while position and root would not, which looks like a bug.
- C: the BPM control would do nothing while the loop sounds.
- Apply at once: cancelling and replanning mid-run, with no defined place to resume when the notes change.
- Stop on any change: defeats stepping through positions while looping.
## Dissent
None. Risk to watch: until the lap ends, the neck shows the new view while the old one sounds. A change made
in the last moments of a lap (about 0.1 s, Tone's look-ahead) is heard one lap later. Both are accepted.
## Implementation notes
- `src/lib/audio.svelte.ts`: `playSequence(lap: () => { midis: number[]; gap: number }, loop: () => boolean)`.
  The module knows nothing of `App` state. `scheduleSequence` and the `audio.test.ts` timings do not change.
- `src/App.svelte`: `lap()` builds the run as `play()` does today, reading state at call time, with
  `gap: 30 / bpm`; it returns empty `midis` if `content.kind` is neither scale nor arpeggio. `bpm` (100) and
  `loop` (false) are session-only `$state` beside `upDown`, shared by both tabs.
- Commit `bpm` on change only, rounded and clamped to 40–240; an empty field gets the last valid value back.
- Always schedule the end-of-lap callback, also with loop off, so the toggle works in both directions
  mid-lap. There: if `loop()` is false, or the new `midis` is empty, end as today
  (`sequencing = false`), without cutting the last note. Never start a first lap with no notes.
- Next lap: starts at the absolute transport time `lapStart + midis.length * gap`, using the values of the lap
  that just ended. Trigger its first note directly with the callback's `time`: an event added at the same tick
  does not run. Schedule the other notes and the lap end at absolute times. Use `scheduleOnce`; do not set
  `transport.bpm`.
- Stop, a tab change and `loadView` cancel everything, including the end-of-lap callback, so no later lap starts.
- Q05 (the turnaround note) is not decided here; its rule belongs in `lap()`.
- `docs/USER_GUIDE.md`, Playback: while looping, changes are heard from the next lap.
- Playwright, after `loadAudio`; keep it to few tests:
  - loop on, change position and BPM during a lap: that lap is unchanged, the next has the new notes and
    spacing, and the lap boundary is evenly timed;
  - loop switched off mid-lap: the lap finishes, then the button returns to Play;
  - Stop during a loop: no further notes start;
  - if a selection without notes can be made by dragging: the loop ends after the current lap.
