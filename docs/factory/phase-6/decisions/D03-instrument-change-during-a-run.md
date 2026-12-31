---
id: D03
question: Q03
status: decided
method: unanimous
class: local
votes: { pragmatist: A, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-6/ballots/Q03.r1.tally.md]
adr:
---
## Decision
Use A: a run goes on when the instrument changes. The lap under way ends on the old instrument, and the next lap takes
the new one, fixed for that whole lap, its closing note included. While the new instrument's samples are not ready, the
lap's notes are dropped; its timing, the clicks and the progression highlight go on. Readiness is checked at each note or
strum, so the sound joins in, in time, as soon as the samples have loaded.
## Why
- `docs/USER_GUIDE.md:190-191` promises that a tuning change is heard from the next lap, and phase-3 D04 rejected stopping
  on a change. A keeps one rule for every change.
- Silence is the project's rule: "Until they are ready notes are dropped" (TICKET-043:31-32; `audio.svelte.ts:8-10`).
- Lap timing and `onStep` do not depend on the sampler (`audio.svelte.ts:187-261`), so a silent stretch breaks neither.
- Readiness per note, not per lap (the ballots differed): the brief drops notes only until the samples are ready, and a
  progression lap can last most of a minute. Silence turning into sound is not a change of timbre.
## Rejected
- B: a loop would play bass pitches on guitar samples (B0 is 15 semitones below D2) until Stop.
- C: the only tuning change that stops a loop; one step in the tuning builder could cross G3 and end it.
- Old sound until the samples are ready: plays notes that TICKET-043 says are dropped.
- Switch from the next note: changes the timbre within a lap.
- Restart the run on the new sound: nothing asks for it, and it loses the player's place.
- Load both sets up front: TICKET-043 loads the bass only when a bass tuning is first used.
## Dissent
None on the option. Two ballots checked readiness once per lap; see Why. Risk to watch: the first switch to an instrument
can leave part of a loop silent, and if its samples fail to load the loop stays silent until Stop or a switch back.
## Implementation notes
This applies only if W10 ships bass samples. Under TICKET-043's licence fallback there is no switch to make.

`src/lib/audio.svelte.ts`
- `export function setInstrument(next: Instrument): void` stores the current instrument. If audio has already been started
  by a gesture, it also loads that instrument's samples, once. It never calls `Tone.start()` itself.
- Separate starting the library (import, `Tone.start()`, transport, draw, `now`) from loading a sample set. The first
  gesture loads only the current instrument: a session restored on a bass tuning requests no guitar samples.
- Keep buffers, readiness and the clicked-note sampler per instrument. Take readiness from that set's own
  `ToneAudioBuffers` `onload`, not from `Tone.loaded()`, which waits for every download. A slow or failed load of one
  instrument must not silence the other. `audioStatus.loading` describes the current instrument.
- `Output.sampler` becomes `sampler(i: Instrument): Sampler | undefined`: `undefined` until the buffers of `i` are ready;
  otherwise made on first use, connected to the run's `gain`, and kept. `cut()` disposes every one it made. Never build
  or trigger a Sampler on buffers that are not loaded: an exception in a Transport callback would end the lap chain
  while `sequencing` stays true.
- `playLap`, in both players: read the instrument once, as the lap begins. Play through a small voice that calls
  `run.sampler(inst)?.triggerAttackRelease(...)` at each note. The closing note of an ↑↓ run uses its own lap's voice.
- `playNote`, `strum`, `playSequence`, `playProgression` and the `schedule*` functions keep their signatures. A click, or
  Play, while the current instrument is not ready does nothing, as today.
- Do not dispose a clicked-note sampler on a switch: clicked notes ring on.

`src/App.svelte`
- Call `setInstrument(instrumentFor(next))` in `setTuning`, not in an `$effect`, and once for the initial tuning.
  Practice and Progression already change the tuning through `setTuning`; Practice needs nothing more.
- The loading line reads "Loading guitar sounds…" (line 384), which is wrong while the bass loads. Adjust the wording.

Docs
- `docs/USER_GUIDE.md`, Playback: a switch between guitar and bass is also heard from the next lap, which is silent until
  the new sounds have loaded. Update the `audio.svelte.ts` row in `CONTEXT.md`.

Browser tests (`e2e/playback.spec.ts`; hold the bass requests as "a progression needs loaded samples to start" does)
- Loop a progression and switch to a bass tuning with the bass requests held: the lap under way still sounds; in the next
  lap no sample starts, the highlight still moves, Stop is still offered and there is no page error. Release the
  requests: strums return, on the grid.
- Loop a scale and switch once both sets are loaded: the change of instrument falls on the lap boundary, and Stop silences it.
- Switch back to guitar while the bass requests are held: the guitar sounds from the next lap.
- `audio.test.ts` should need no change.
