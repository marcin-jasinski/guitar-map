---
id: D03
question: Q03
status: decided
method: judge
class: local
votes: { pragmatist: A }
vote_changes: {}
models: { pragmatist: sonnet, judge: opus }
tallies: [docs/factory/phase-3/ballots/Q03.r1.tally.md]
adr:
---
## Decision
Use A: *Click* and *Chords* take effect at once, from the next beat or strum. Every beat and strum of the lap
is scheduled whatever the toggles say, and each callback reads its toggle when it fires. A strum already
sounding rings out. *Count-in* is read at Play.
## Why
- The brief's next-lap rule covers "chords, tempo or voicing" (TICKET-033, line 39). The toggles are not
  named there and are not inputs to `planLap` (line 29); they change what is heard, not the plan.
- Without ⟳ there is no next lap, so under B a switch would do nothing until the next Play. With ⟳ it could
  take 48 s (12 bars at 60 BPM).
- A needs only a condition in the callback, with no extra state.
## Rejected
- B: the switch looks broken in a long lap, and has no effect at all without ⟳.
- C (also mute what is ringing): not asked for; a strum rings for 4 s at most.
- D (*Click* at once, *Chords* from the next lap): two rules for two neighbouring toggles.
## Dissent
None (one ballot). Risk to watch: callbacks run about 0.1 s ahead of the sound, so a switch made just before a
beat acts one beat or strum later. This is accepted.
## Implementation notes
Names are suggestions; the behaviour is binding.
- `src/lib/Progression.svelte`: session-only `$state`, `click` (false) and `chordsOn` (true; not `chords`, which
  reads like `prog.chords`). Hand playback a getter, not the values, so callbacks see the current state.
- In the callback: strum if the event has a `chord` and `chordsOn` is true; click if the event is in the count-in
  or `click` is true. The count-in always clicks (scope.md).
- `planLap` gets no toggle parameter. Lap length, strum times and strum durations do not depend on the toggles.
- *Chords* switched on in the middle of a chord: wait for the next scheduled strum, with no catch-up strum.
- Whether the highlighted step moves with *Chords* off is Q02, not decided here.
- `docs/USER_GUIDE.md`: *Click* and *Chords* act from the next beat or strum; other changes from the next lap.
- Playwright, after `loadAudio`, best added to the plain-metronome test: without ⟳, switch *Chords* off and
  *Click* on during the lap; clicks are then recorded and no further strum starts in that same lap.
