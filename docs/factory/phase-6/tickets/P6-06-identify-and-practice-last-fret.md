---
id: P6-06
title: Fit the Identify frets and the Practice ranges to the last fret
status: done
plan_tasks: [6.3]
decisions: [D02]
spec: []
worker: implementer
depends_on: [P6-03, P6-04]
size: M
issue:
commit: 7531279
fix_rounds: 0
---
## Goal
When the tuning gets a capo, Identify strings set above the new last fret are muted and the others keep their frets, on screen or parked. Practice offers the whole shortened neck as its third range and never asks for a fret that is gone.

## Context
Brief: `wayfinder/tickets/041-capo.md`. Since P6-03 `Tuning` has `capo?: number` and `theory.ts` exports `lastFret(tuning)`. Since P6-04 a share link or favorite can bring a capo; the capo select comes in P6-07.
- `src/App.svelte` `setTuning(next)`: every tuning change of every tab goes through it. If the string count changes, it deletes `stash.identify` and resets an active Identify view to `defaultFrets`; otherwise it returns early.
- `src/App.svelte`, Identify's fret selects (about line 444): options `0` to `LAST_FRET`.
- `src/lib/identify.ts` (pure, imports only `theory.ts`): `defaultFrets`.
- `src/lib/quiz.ts`: `FRET_RANGES = [4, 12, LAST_FRET]`; `Setup.lastFret` is the chosen range; `nextRound(round, rng, tuning)` keeps it when the tuning changes.
- `src/lib/Practice.svelte` has its own `TuningPicker` and `Fretboard`. Its `setTuning` sets the tuning and asks `nextRound(round, rng, next)` in the same update.

**Rules that bind this ticket**
- The brief is the project owner's settled decision and beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite the brief (`TICKET-0NN`) where the reason is there.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; keys of `SCALES` and `CHORDS` are never renamed.
- Shapes are computed from intervals and tunings, never authored per tuning.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser behaviour in Playwright under `e2e/`
  with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket names it; name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. If Chromium is missing: `npx playwright install chromium`.
- Line numbers below are from before the phase and may have shifted.

## Decisions to apply
**D02, Identify frets above the last fret** (`docs/factory/phase-6/decisions/D02-…md`)
When the tuning changes, mute (set to `null`) only the Identify strings whose fret is above `lastFret` of the new tuning, in `setTuning`, in the same update, for the active and the parked view. Every other fret keeps its number. Lowering or removing the capo does not bring a muted string back. Another string count still resets the view to `defaultFrets`.
- `identify.ts`, beside `defaultFrets`:
  `export const fitFrets = (frets: (number | null)[], last: number): (number | null)[] => frets.map((f) => (f !== null && f > last ? null : f));`
- `setTuning(next)`: keep the string-count branch. Otherwise, after `tuning = next`, apply `fitFrets(c.frets, lastFret(next))` to both `content` and `stash.identify` where the kind is `identify`. No `$effect`. Do not make it depend on `tab`: under Practice, `content` is still the view beneath. Both may be the same object; applying it twice is harmless. Update the doc comment.
- `loadView` calls `setTuning` before it stashes the old content, so the old Identify frets are fitted too. Keep that order.
- The fret selects offer `0` to `lastFret(tuning)`.

**Q06, Practice ranges** (answered by the brief: `lastFret(tuning)` wherever `LAST_FRET` limits something)
- The third range is the whole neck: 0–19 with capo 5, 0–13 with capo 11. It is always longer than 0–12. A player on it stays on it when the capo changes, in both directions.
- The new question is made with the refitted range, in the same update as the tuning, and the score is kept.
- Without a capo the ranges read 0–4, 0–12 and 0–24. Keep `FRET_RANGES` exported as it is, since existing tests use it, and derive the offered ranges, for example `FRET_RANGES.map((f) => Math.min(f, lastFret(tuning)))`.

**Trap**: in `nextRound`, "on the whole neck" means `setup.lastFret === lastFret(setup.tuning)` for the *old* tuning.

## Acceptance criteria
- [x] AC1 (D02): `fitFrets` with last 19 keeps 19, turns 20 into `null`, and leaves `null` and lower frets alone.
- [x] AC2 (D02, in the browser): a parked Identify view with 22 on one string and a low fret on another, after a capo of 5 arrives by a share link to a scale, shows `×` for the first and the low fret unchanged for the second.
- [x] AC3 (TICKET-041): with capo 5 the Identify selects offer `×` and 0–19.
- [x] AC4 (Q06): Practice offers 0–4, 0–12 and 0–19 with capo 5. `nextRound` takes the whole-neck range from 24 to 19 and back to 24, keeps 4 and 12, keeps the score, and never asks beyond the range in any of the three quizzes.
- [x] AC5 (TICKET-041): without a capo nothing changes, and all existing tests pass unmodified.
- [x] AC6: `CONTEXT.md` matches: `fitFrets` in the `identify.ts` row, the ranges in the `quiz.ts` row, and what `setTuning` does to `identify` frets in the glossary.
- [x] AC7: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1: `src/lib/identify.test.ts`. AC4: `src/lib/quiz.test.ts`, with an injected `rng`; the range buttons in `src/lib/Practice.test.ts` (server render).
- AC2, AC3: one short new test in `e2e/identify.spec.ts` with `openInTab` and `hashOf` from the fixtures. P6-07 extends it with the capo select.

## Files likely touched
- `src/lib/identify.ts`, `src/lib/quiz.ts`, `src/lib/Practice.svelte`, `src/App.svelte`, with their tests; `e2e/identify.spec.ts`; `CONTEXT.md`

## Out of scope
- The capo select, re-clamping the window, resetting the step and clearing the region (P6-07); the user guide (P6-07).
- Remembering muted frets, moving a fret to the last one, or lowering fret numbers to keep the pitch: D02 rejected these.

## Notes
- Decided: the offered ranges are an exported `fretRanges(tuning)` in `quiz.ts`, because the unit test and `Practice.svelte` both need them.
- Tester r1, AC1: `src/lib/identify.test.ts` "only the strings set above the last fret are muted".
- AC2: `e2e/identify.spec.ts` "a capo mutes the strings set above the new last fret, parked or on screen, and shortens the selects"; the added "a capo that arrives before Identify was ever left…" covers the active view and removing the capo.
- AC3: the first of those two tests (options `×` and 0–19 with capo 5).
- AC4: `src/lib/quiz.test.ts` "the ranges with a capo (TICKET-041)"; `src/lib/Practice.test.ts` "with a capo the third range is the whole shortened neck".
- AC5: all existing tests pass with no existing assertion changed (only imports extended and tests appended).
- AC6: no test; checked by reading the `CONTEXT.md` diff (module rows and glossary).
- AC7: gate at prefix `.tmp/P6-06.r1`: check clean, 980 unit and 71 browser tests pass.
