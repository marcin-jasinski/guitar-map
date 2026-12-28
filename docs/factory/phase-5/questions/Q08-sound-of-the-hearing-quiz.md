---
id: Q08
status: answered
impact: medium
blocks: [W08]
answered_by: docs/factory/phase-3/decisions/D01-stop-and-ringing-notes.md#decision
---
## Question
Through which playback route does "Hear the interval" sound, so that leaving the tab silences it?
## Context
**Answer:** `playSequence` in `src/lib/audio.svelte.ts`, with a lap of the two notes and no loop. "Leaving the tab stops sound and
timers" (TICKET-039), and `stopSequence` cuts only what playback started: notes from `playNote` ring on by decision D01 and cannot be
taken back. A new run also replaces the old one, so Replay and the next question never overlap the last.
## Known options
- A: `playSequence`, stopped with `stopSequence`.
- B: `playNote` twice with a timer. The note already started would ring on after leaving.
## Constraints
No change to the audio module is needed. The second note is always the higher one.
