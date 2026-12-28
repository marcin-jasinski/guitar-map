---
id: D02
question: Q02
status: decided
method: judge
class: local
votes: { pragmatist: A }
vote_changes: {}
models: { pragmatist: sonnet, judge: opus }
tallies: [docs/factory/phase-3/ballots/Q02.r1.tally.md]
adr:
---
## Decision
Use A: with *Chords* off, the highlighted chord still moves through the progression at each chord's start,
exactly as with *Chords* on. The toggle only drops the strum. It does not depend on *Click*: with both off,
playback is silent and the highlight still moves.
## Why
- The brief describes *Chords* as a sound switch, "off leaves only the click" (TICKET-033, line 23). It does not
  say that the view stops.
- The goal is "something to practise over" (line 11): the player can practise the changes over the click alone.
- The click runs on the same Transport, so the step is still in time with what is heard (lines 34-35).
- `planLap` has no input for the toggles, so the lap is the same either way (line 29).
- One path in the code: set the step, then strum if *Chords* is on, as `lap()` does today
  (`src/lib/Progression.svelte:144-145`).
## Rejected
- B (stays still): chord lengths would have almost no effect, and the player would have to step by hand in time.
- C (moves only if *Click* is on): ties together two toggles that are independent.
- D (a separate "follow" toggle): a new control the brief does not ask for.
## Dissent
None (one ballot). Risk to watch: a player who wants a still neck while the metronome runs has no option for it.
Changing to B later is one condition.
## Implementation notes
- `planLap` (`src/lib/transport.ts`) takes no *Chords* flag and always gives the `chord` indices.
- `src/lib/Progression.svelte`: for each event with a `chord`, update the step through `Tone.getDraw()`
  whether or not *Chords* is on; strum only when it is on. Do not schedule the step inside the strum branch.
- Keep the guards for a removed chord and for draw callbacks that run after Stop.
- The step does not move during the count-in.
- When a change of the toggle takes effect during playback is Q03.
- e2e, in the plain metronome test: *Chords* off, *Click* on: clicks are recorded, no sample starts, and the
  highlight reaches the second chord.
- `docs/USER_GUIDE.md`: one sentence saying that with Chords off the highlighted chord still moves.
