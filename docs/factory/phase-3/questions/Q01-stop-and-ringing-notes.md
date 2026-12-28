---
id: Q01
status: decided
decision: D01
impact: medium
blocks: [W03, W05]
---
## Question
When Stop is pressed, does the chord that is already sounding ring out, or is it cut?
## Context
The plan's Done-when says "Stop silences everything". The brief says "Stop silences pending clicks and
strums". Today a stopped run lets the last note ring, at most 1.4 s. Now a strum may ring for 4 s, so the
difference is easy to hear. Part of a strum may also be with Web Audio already: Tone runs callbacks about
0.1 s ahead, and the strings are staggered by 0.045 s.

`Sampler.releaseAll` cannot cut these notes: `triggerAttackRelease` forgets its sources at once (comment on
`stopSequence` in `src/lib/audio.svelte.ts`). A cut needs a gain node for playback, or `triggerAttack` with
its own release. The same Stop also runs on tab change, on a favorite or link load, and for scale runs.
## Known options
- A: Cancel only what has not started; sounding notes ring out, up to 4 s. Notes of a strum already handed
  over still sound.
- B: Cancel pending events and quickly fade everything playback has started, including the rest of a strum
  under way. Single notes and chords the player clicks are not affected.
- C: As B, but by silencing the whole sampler output, clicked notes included.
## Constraints
- Must satisfy both the plan's and the brief's wording, and be provable with the e2e recorder.
- Play straight after Stop must sound normally, with no click from an abrupt cut.
- The `Sampler` type and the timings in `audio.test.ts` stay as they are for existing calls.
- No new dependency.
