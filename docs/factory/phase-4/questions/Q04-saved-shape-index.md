---
id: Q04
status: answered
impact: low
blocks: [W01]
answered_by: wayfinder/tickets/037-more-chords.md#what-to-build
---
## Question
The filter removes shapes, so an old chord favorite may open on another shape of the same chord. Migrate it?
## Context
A favorite stores `display.anchor`, an index into `chordVoicings()`. Plain triads, sixths and sevenths keep their count in
standard tuning; `maj7 shell` goes from 375 to 345 shapes over 17 roots, and foreign-bass slash chords lose more (Q03).

**Answer:** no migration. The brief says the search "first considers only shapes that sound every non-optional tone";
`Store.version` stays 1, and an index that is too high is clamped by `board()`. Phase 1 answered the same question
in the same way (`docs/factory/phase-1/questions/Q06-saved-shape-index.md`). Report it in the Resolution and `REPORT.md`.
Pinned progression voicings are stored as frets and are checked by `pinFits`, which does not change.
## Known options
- A: Accept the shift and report it.
- B: Translate old indexes when loading.
## Constraints
Saved user data must keep loading (`.claude/factory.md`).
