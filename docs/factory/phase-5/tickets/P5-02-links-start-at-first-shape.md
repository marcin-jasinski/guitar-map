---
id: P5-02
title: Start at the first shape when a link opens content in another tab
status: done
plan_tasks: [5.2]
decisions: []
spec: []
worker: implementer
depends_on: []
size: S
issue:
commit: 4bb8259
fix_rounds: 0
---
## Goal
Content opened from another tab, such as a scale degree sent to the Chord tab, starts at its first shape or root instead of the step the player happened to be on. The "Open in Chord tab" links of the Identify tab (P5-04) will rely on this.

## Context
A deferred finding of the last phase (H2 in `docs/factory/phase-4/reviews/holistic.md`), taken into this unit because TICKET-036 sends its links through the same function.
- `src/App.svelte`: `openContent(c)` stops playback, parks the current content and switches to the tab of `c`, but leaves `display.anchor`, the step that all tabs share. `resetStep()` sets it to 0; its comment reads "Changing what is shown invalidates which shape or root you were on", and every root, type and scale select calls it.
- Example today: C major, Octaves, root 5, degree V, "Open in Chord tab" shows G as "Shape 5 of 10".
- All links go through `openContent`: "Open in Chord tab", "Add to overlay", "Scales that fit", and the two of the Progression tab ("Open in the Chord tab" on a chord and "Solo on").

**Rules that bind this ticket**
- TICKET-036 (`wayfinder/tickets/036-chord-identifier.md`) is the project owner's settled decision; it beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite the brief (`TICKET-0NN`) where the reason is there.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; keys of `SCALES` and `CHORDS` are never renamed.
- Shapes are computed from intervals and tunings, never authored per tuning.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser behaviour in Playwright under `e2e/`
  with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket names it, or deliberately changes the behaviour it pins; name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
**Q05, the step kept by opened content** (answered by finding H2)
- Call `resetStep()` in `openContent`, for every link, old and new.
- A plain tab switch keeps the step: do not change `switchTab`. Loading a favorite or a share link keeps its saved step: do not change `loadView`.
- The step is shared, so going back to a scale in Octaves then shows its first root, as after any chord change. That is intended.

## Acceptance criteria
- [x] AC1 (Q05): after stepping on, a link that opens content in another tab shows "Shape 1 of N" (or root 1 in Octaves).
- [x] AC2 (Q05): a plain tab switch still keeps the step.
- [x] AC3: `docs/USER_GUIDE.md` says in one sentence that a chord or scale opened from another tab starts at its first shape or root.
- [x] AC4: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2: one Playwright test in `e2e/app.spec.ts`: on the Chord tab step to shape 3, switch to Scale and back and still see shape 3; then on Scale select a degree, "Open in Chord tab", and see "Shape 1 of".
- AC3: read the diff.

## Files likely touched
- `src/App.svelte`, `e2e/app.spec.ts`, `docs/USER_GUIDE.md`

## Out of scope
- A step per tab, or restoring the step on the way back.
- Changing the Show mode or the position window when a link is followed.
- Ticking task 5.2 in `docs/plan.md`; P5-04 does that.

## Notes
No existing browser test was found that expects the old step after a link.
Decided: the AC1 test also follows a "Scales that fit" link in Octaves, because AC1 names root 1 as well as shape 1.
Tester r1, AC to test mapping ("link test" = `e2e/app.spec.ts` "a link to another tab starts at the first shape or root, a plain tab switch keeps the step"):
- AC1: link test ("Open in Chord tab" shows Shape 1, "Scales that fit" shows Root 1); "Add to overlay" and the two Progression links share `openContent`. Fails with `resetStep()` removed from `openContent`.
- AC2: link test (Shape 3 and Root 3 survive plain tab switches). Fails with `resetStep()` added to `switchTab`.
- AC3: diff of `docs/USER_GUIDE.md` (one sentence, no automated test).
- AC4: gate r1 passed (check, 650 unit, 57 e2e); link test 10/10 with `--repeat-each=10`.
