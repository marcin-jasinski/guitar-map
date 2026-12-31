---
id: Q03
status: decided
decision: D03
impact: medium
blocks: [W10]
---
## Question
What happens to a scale, arpeggio or progression that is playing when the player switches between a guitar and a bass tuning?
## Context
TICKET-043 says that `App.svelte` tells the audio module when the instrument changes and that notes are dropped until the samples are ready.
It does not mention a run in progress. In `src/lib/audio.svelte.ts` a run owns one output with one sampler, made at its start (`newOutput`), and
the user guide promises that a tuning change made during a loop is heard from the next lap. On the first bass tuning the samples are still loading at that moment.
Practice is not affected: it stops the sound and starts a new run on every tuning change.
## Known options
- A: The next lap uses the new instrument; the lap under way ends on the old one. Keeps the promise fully. A run needs a sampler per
  instrument, and a rule for a lap that begins before the samples are ready (silent, or still the old sound).
- B: The run keeps its instrument until it ends; the next Play uses the new one. Smallest change, but a loop then plays bass notes with guitar samples.
- C: Switching the instrument stops the run. Clear and simple; differs from every other tuning change, which lets a loop go on.
## Constraints
- `playNote`, `strum` and `playSequence` keep their signatures.
- `stopSequence` still cuts everything the run started; clicked notes ring on.
- No timbre change within a lap. Playback timing and the progression highlight must not break while samples load.
