---
previous_run: phase-5
next_unit: Phase 6
outcome: unchanged
follow_ups: []
---
## Carried over
- None. All 8 tickets are done and none is parked. The only major finding (H1, the tab bar was wider than a phone
  screen) was fixed in the run (c710d10).
- The deferred findings are minor or nit (P5-03 SS1, P5-04 C1, P5-07 C1, H2, H3) and stay in
  `docs/factory/phase-5/REPORT.md`; their severity does not make them follow-up tasks.
- Acceptance and quality checks were not configured, so they left no findings.
- Phase 5 has no open "Done when" item. The two open `(manual)` items of Phases 2 and 3 stay with the human.
## Needs a human
- None. D02 and D04 were decided by the judge, but both are `class: local`; no decision is `class: adr`.
- Phase 6 tasks still fit the code: a search of `src/` finds no capo, left-handed setting or `instrumentFor`, and
  `PRESET_TUNINGS` (`src/lib/theory.ts`) has no bass tuning.
- Phase 5 added places that these tasks must reach. The briefs already cover them ("every tab", and `lastFret`
  "wherever `LAST_FRET` limits drawing, searching or validating"), so no task is added:
  - 6.2 and 6.4: Practice has its own `TuningPicker` and `Fretboard` (`src/lib/Practice.svelte:218`, `:224`).
  - 6.3: `LAST_FRET` also limits the quiz ranges (`src/lib/quiz.ts:37`), the string selects of Identify
    (`src/App.svelte:444`) and `parseFrets` (`src/lib/store.svelte.ts:260`), which checks frets without knowing the
    tuning.
