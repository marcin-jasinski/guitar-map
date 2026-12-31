---
id: Q07
status: answered
impact: low
blocks: [W01, W04]
answered_by: wayfinder/tickets/033-tempo-metronome.md#what-to-build
---
## Question
What tempo, meter and lengths do new chords and loaded presets get, for example in 3/4?
## Context
**Answer:** a chord without `beats` lasts 4 beats in every meter: "integer 1–16, default 4". The default does
not follow `beatsPerBar`. Presets hold no tempo, so loading one keeps the current `bpm` and `beatsPerBar`:
`wayfinder/guitar-map/progressions-spec.md` §2 says that a preset keeps the root and switches only the
tonality, and `loadPreset` in `src/lib/Progression.svelte` already works that way. A favorite or link without
the fields uses the defaults (100 BPM, 4 beats), not the values of the view before it.
## Known options
- A: As above.
- B: New chords last one bar of the current meter; presets reset the tempo.
## Constraints
Stored fields stay optional; old data must keep loading.
