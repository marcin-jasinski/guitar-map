---
id: P6-07
title: 'Add the "Capo" select on every tab'
status: done
plan_tasks: [6.3, 6.4]
decisions: [D02]
spec: []
worker: implementer
depends_on: [P6-02, P6-04, P6-05, P6-06]
size: M
issue:
commit: 181e4be
fix_rounds: 0
---
## Goal
A "Capo" select under Tuning, None or 1 to 11, sets the capo on every tab. The neck, sound, window and shapes follow in the same update. Choosing or editing a tuning keeps the capo.

## Context
Brief: `wayfinder/tickets/041-capo.md`. In place: `Tuning.capo?: number`, `lastFret(tuning)` and all searches (P6-03), saved data and names (P6-04), the drawn neck (P6-05), Identify frets and Practice ranges in `setTuning` and `nextRound` (P6-06), the "Left-handed neck" checkbox in the picker (P6-02).
- `src/lib/TuningPicker.svelte` is rendered on all six tabs. `set()` builds `{ name: undefined, strings }`; choosing an entry clones it; `save()` calls `collectTuning(named)` and assigns `named` back.
- `src/App.svelte`: `setTuning(next)` receives every tuning change. `win` is the position window, `clamp()` (about line 180) still uses `LAST_FRET`, `resetStep()` sets `display.anchor` to 0, and `selection` is the dragged region. `Progression.svelte` has its own region, cleared by its exported `reset()`, reached as `progressionTab?.reset()`.
- `loadView` calls `setTuning` first and sets window and step after it. That order is right: keep it.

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
**Brief**
- Control: a "Capo" select under Tuning (None, 1–11). Changing it re-clamps the window and resets the voicing/octave step. Choosing another tuning keeps the capo.

**D02, Identify** (`docs/factory/phase-6/decisions/D02-…md`): a capo mutes only the Identify strings whose fret is above the new last fret; removing the capo does not bring them back. Built in P6-06; here it is proven with the control.

**Q07** (answered by the brief): every view the app can save must parse, so the window is clamped on every capo change, whatever tab is open. `parseSnapshot` refuses a window beyond `lastFret(tuning)`, and a refused session is lost.

**Scope, local choices**
- The select goes under the tuning select. "None" is stored as no field at all: never `0` or `undefined` kept as a key in saved data.
- A dragged region is cleared when the capo changes, on every tab, the Progression tab's own one too; it may reach past the new last fret.
- Loading a favorite or link brings that view's own capo, or none.
- A run that is playing goes on; the new pitches are heard from the next lap, as with any tuning change.

**Traps**
- `set()` and choosing a preset both lose the capo today; string edits, added and removed strings must keep it too.
- `save()` must keep the capo on the current tuning, although the stored tuning has none.
- `setTuning` reacts only to the string count at first, with an early return. A change can bring a new capo and a new string count at once (a favorite), and both must be handled. Do it in this function, not in an `$effect`: a view that does not fit must never be drawn or saved.
- A plain tuning change, without a capo change, keeps the window, step and region as today.

## Acceptance criteria
- [x] AC1 (TICKET-041): the select is on all six tabs with None and 1–11. Choosing a preset, editing a string, adding or removing one and "Save tuning" keep the capo.
- [x] AC2 (TICKET-041, in the browser): standard tuning, capo 2: the A major chord reads `3-2-0-0-0-3`, and its open low E, set on Identify or drawn on the whole neck, sounds F♯2.
- [x] AC3 (TICKET-041): changing the capo re-clamps the window with `lastFret(tuning)` and resets the voicing or octave step, also when it is changed on Progression, Identify or Practice.
- [x] AC4 (Q07, in the browser): with the window at frets 20–24, a capo of 5 chosen on another tab leaves the window at 15–19, and a refresh brings that view back and not the default.
- [x] AC5 (TICKET-041, in the browser): saving a favorite with a capo and loading it restores the capo, and the tuning list gets no new entry.
- [x] AC6 (D02, in the browser): with 22 on one Identify string and a low fret on another, capo 5 gives `×` and leaves the other; a refresh keeps this; with None again the string still reads `×`.
- [x] AC7: a dragged region is cleared by a capo change on the sidebar tabs and on Progression.
- [x] AC8 (TICKET-041): with capo 5 nothing is drawn, searched or played above fret 19 on any tab. Without a capo all existing tests pass unmodified.
- [x] AC9 (brief, "Done when"): `docs/USER_GUIDE.md` describes the capo (relative frets, sounding roots, the shorter neck, what happens to Identify frets, pins and Practice ranges) and corrects "all 24 frets", "0–24" and similar. `CONTEXT.md` and, where it changes, `README.md` match. Task 6.3 is ticked in `docs/plan.md`.
- [x] AC10: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1: server render in `src/lib/TuningPicker.test.ts` for the options and the selected value; keeping the capo in the browser test. If the rebuilding of a tuning is a pure function, test it in `src/lib/theory.test.ts`.
- AC2–AC5, AC7: `e2e/capo.spec.ts` (new), two tests at most. Pitch: `played()` gives the playback rate; F♯2 is one semitone below the sample G2, so `2 ** (-1 / 12)`.
- AC6: extend the test that P6-06 added to `e2e/identify.spec.ts`.
- AC8: covered by the unit tests of P6-03, P6-05 and P6-06; check that no `LAST_FRET` limits anything in `src/` any more, apart from its definition, `lastFret`, `FRET_RANGES` and the form check of pins in `parseFrets`.

## Files likely touched
- `src/lib/TuningPicker.svelte`, `src/lib/TuningPicker.test.ts`, `src/App.svelte`, perhaps `src/lib/theory.ts` and its test
- `e2e/capo.spec.ts` (new), `e2e/identify.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 6.3)

## Out of scope
- Shape names in the heading and the rail (P6-08), closing TICKET-041 (P6-08).
- Partial capos, suggesting a capo position.

## Notes
- Decided: the capo is set through a small pure `withCapo(tuning, capo)` in `theory.ts`, because the select, the preset choice and the string edits all need "none is no field".
- Decided: `setTuning` calls the existing `progressionTab?.reset()` to clear the Progression tab's own region, because that method already does only this.
- Changed existing test: `e2e/identify.spec.ts` "a capo that arrives before Identify was ever left…", steps appended for AC6 as the test plan names; no existing assertion changed.
- AC → test (round 1, tester; gate 982 unit, 73 browser pass; capo and identify capo tests 20/20 with --repeat-each=5):
  - AC1: `TuningPicker.test.ts` "the \"Capo\" select is under the tuning select…"; `e2e/capo.spec.ts` "a capo moves the sound…" (all six tabs, preset, edit, add, remove, save); `theory.test.ts` withCapo.
  - AC2: `e2e/capo.spec.ts` "a capo moves the sound…" (3-2-0-0-0-3, F♯2 on Identify; tester ADDED the same from the open string on the whole neck).
  - AC3, AC4: `e2e/capo.spec.ts` "another capo fits the window…" (tester ADDED: the window cannot be stepped past the last fret).
  - AC5: `e2e/capo.spec.ts` "a capo moves the sound…" (favorite with and without a capo, tuning list unchanged).
  - AC6: `e2e/identify.spec.ts` "a capo that arrives before Identify was ever left…".
  - AC7: `e2e/capo.spec.ts` "another capo fits the window…" (sidebar and Progression regions).
  - AC8: unit tests of P6-03, P6-05, P6-06; no `LAST_FRET` limit left in `src/` outside the allowed places (grep); existing tests unchanged apart from the named one.
  - AC9: no automated test; `USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `plan.md` read in the diff.
  - AC10: gate.
