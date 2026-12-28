---
previous_run: phase-3
next_unit: Phase 4
outcome: unchanged
follow_ups: []
---
## Carried over
- None. All 7 tickets are done and none is parked. The only major finding (H1, session not saved during a
  fast loop) was fixed in the run (5b9d0ee) with a regression test. The deferred findings are minor or nit
  (P3-01 C1, P3-07 S1, H2) and stay in `docs/factory/phase-3/REPORT.md`.
- Acceptance and quality checks were not configured, so they left no findings.
- The only open "Done when" item of Phase 3 (by ear, looping has no gap and the click sits with the chords)
  is `(manual)`. It stays with the human and is not a task.
## Needs a human
- None. D02, D03 and D05 were decided by the judge, but all are `class: local`; no decision is `class: adr`.
- Phase 4 tasks still fit the code. Phase 3 did not change `src/lib/theory.ts` or `src/lib/view.ts`, which hold
  `CHORDS`, `SCALES`, `diatonicTriads` and `chordVoicings`. In `src/lib/progression.ts` it only added the tempo
  constants and `Chord.beats`; `parseChord`, `inferParent` and `chordCandidates` are as they were.
