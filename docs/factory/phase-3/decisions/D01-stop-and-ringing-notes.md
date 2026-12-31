---
id: D01
question: Q01
status: decided
method: unanimous
class: local
votes: { pragmatist: B, architect: B, skeptic: B }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-3/ballots/Q01.r1.tally.md]
adr:
---
## Decision
Use B: Stop cancels all pending events and quickly fades (about 40 ms) everything playback has started:
scale runs, progression strums and the click. Playback gets its own output (a gain with its own sampler,
built from the already loaded buffers). Stop fades that output and discards it; the next Play builds a new
one. Notes and chords the player clicks use the existing sampler and are not affected.
## Why
- The plan says "Stop silences everything" (docs/plan.md:79) and the brief "pending clicks and strums"
  (TICKET-033). B meets both; a strum ringing up to 4 s after Stop does not meet the first.
- `releaseAll` cannot do it: `triggerAttackRelease` empties `_activeSources` at once (tone 15.1.22 Sampler.js).
- Fading the output also silences strings and clicks already handed to Web Audio.
- The output must be replaced, not unmuted: old sources are still alive and would return on Stop, then Play.
- `stopSequence` also runs on every tab change and view load (App.svelte:181, 239), so clicked notes stay out.
## Rejected
- A: a strum keeps ringing for up to 4 s after Stop.
- C: a tab change would cut a note the player clicked, and it needs the output replaced anyway.
- D (`triggerAttack` with own release): `triggerRelease` works by pitch, so clicked and playback notes interfere.
- E, B2 (track and stop each source): more bookkeeping, and stopping a source not yet started is fragile.
- B1 (one lasting gain, restored on Play): brings old tails back.
## Dissent
None. Risk to watch: building a second sampler from loaded buffers was confirmed by reading Tone's source,
not by running it. This also changes today's scale runs, whose last note rings after Stop; that is intended.
## Implementation notes
Names below are suggestions; the behaviour is binding.
- `src/lib/audio.svelte.ts`: load the buffers once in `ensureLoaded` (`new Tone.ToneAudioBuffers({ urls: SAMPLES,
  baseUrl: BASE_URL })`, then `Tone.loaded()`). Build both samplers with `urls: { D2: buffers.get('D2'), ... }`.
  No second download. Do not dispose the shared buffers; disposing a sampler clears only its own wrappers.
- `playNote` and `strum` keep the sampler that goes to the destination. Scale runs, progression strums and the
  click synth connect only to the playback output `{ gain, sampler }`, made when a run starts.
- Stop: `transport.cancel()`, `transport.stop()`, forget the output, then
  `old.gain.gain.rampTo(0, 0.04, Tone.immediate())` (not `now()`, which adds the lookahead). Dispose the old
  gain, sampler and click synth about 0.5 s later. Never ramp it back up. No-op before audio has loaded.
- Scheduled callbacks capture their own output, so a late one cannot play into a new run.
- Fade on Stop, tab change, view load, and when a new run replaces the old one. A run that ends by itself must
  not fade: its last note or strum rings for its scheduled length. Today `lap()` ends through
  `stopProgression()`, so separate "finished" from "stopped". A lap boundary in a loop must not fade either.
- The `Sampler` type, `scheduleNote`, `scheduleSequence` and the default strum timing stay as they are.
- `e2e/fixtures.ts`: starts alone cannot prove a cut. Tap what connects to the real `AudioDestinationNode` into an
  `AnalyserNode` (patch `AudioNode.prototype.connect` in the init script) and expose the level. First check that
  the tap reads a non-zero level under Tone's wrapped context. `played()` keeps counting samples only.
- Tests: during a long chord the level is above zero, and after Stop it reaches near zero well before the chord
  would have ended; no new starts after Stop; Play straight after Stop is audible and throws nothing.
  Cover "a clicked note survives a tab change" with a test or in review.
- `docs/USER_GUIDE.md` and `CONTEXT.md`: Stop cuts what playback started; notes and chords you click ring on.
