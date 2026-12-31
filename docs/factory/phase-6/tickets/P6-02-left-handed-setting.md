---
id: P6-02
title: 'Add the "Left-handed neck" setting with stepping in screen direction, and close TICKET-040'
status: done
plan_tasks: [6.2]
decisions: []
spec: []
worker: implementer
depends_on: [P6-01]
size: M
issue:
commit: 700692f
fix_rounds: 0
---
## Goal
A "Left-handed neck" checkbox under Tuning mirrors the neck on all six tabs and is remembered as a preference of the player. A neck that overflows starts at its nut, and in position mode the arrows move the window the way they point. This ticket closes TICKET-040.

## Context
Brief: `wayfinder/tickets/040-left-handed.md`.
- `src/lib/Fretboard.svelte` has the `lefty` prop since P6-01. It has four call sites: two in `src/App.svelte` (Identify; Scale, Chord and Arpeggio), one in `src/lib/Progression.svelte`, one in `src/lib/Practice.svelte`.
- `src/lib/TuningPicker.svelte` is rendered on all six tabs, so a control placed in it reaches every tab.
- `src/lib/store.svelte.ts`: `Store = { version: 1; favorites; customTunings }`, saved whole under `guitar-map/v1`. `load()` returns stored data unchecked. `backupText` in `src/lib/backup.ts` writes only favorites and tunings.
- `src/App.svelte`: `nudge(d)` serves `←` `→` and the ◄ ► buttons, whose `aria-label`s are "Previous" and "Next". For one chord or in Octaves it steps through a list; otherwise it moves `win`.
- `Fretboard.svelte`: the neck scrolls inside `.scroll` below its minimum width of 1040 px. The component is mounted anew on some tab changes.
- `e2e/fixtures.ts`: `clickCell(page, string, fret)` assumes an unmirrored neck 1214 units wide.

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
- A "Left-handed neck" checkbox under the Tuning section, on every tab with a sidebar.
- It is a preference of the player, not of a view. Store it as `settings?: { lefty?: boolean }` in `Store`. Do not put it in favorites, the session snapshot or share links.
- When the neck overflows (narrow screens), scroll it to the nut on first render and when the setting changes, so a left-handed player does not start at fret 24.
- In position mode ← → and ◄ ► follow the screen: → moves the window right, toward the nut. For lists (voicings, octave roots) → stays "next". `aria-label`s say "lower frets" / "higher frets" in position mode.
- Text readouts such as `x-3-2-0-1-0` stay low string to high.

**Scope, local choices**
- The checkbox goes in `TuningPicker`, under the tuning select. Practice and Progression read the setting from the store.
- In whole-neck mode, or with a dragged region, ← → still move the window as today, in screen direction.
- The labels follow the effect: left-handed, ◄ is "higher frets" and ► "lower frets". Voicings and Octaves keep "Previous" and "Next".

**Traps**
- Read the setting as `store.settings?.lefty === true`: stored data is unchecked, and old data has no `settings`.
- Do not write `settings` before the player uses the checkbox: `e2e/app.spec.ts` expects a fresh store to equal `{ version: 1, favorites: [], customTunings: [] }`.
- Importing a backup must keep the setting. `Favorites.svelte` assigns the two lists only, so nothing should be needed there; test it.
- The window's key handler ignores keys while an `INPUT` has the focus, the checkbox included. Keep that; move the focus away in tests.

## Acceptance criteria
- [x] AC1 (TICKET-040): the checkbox is on all six tabs and mirrors the neck of each.
- [x] AC2 (TICKET-040, in the browser): clicking a note plays it, clicking a fret centres it, and dragging selects the area under the pointer, in both orientations.
- [x] AC3 (TICKET-040, in the browser): the setting survives a refresh, and loading a favorite does not change it.
- [x] AC4 (TICKET-040): favorites, the session, share links and the backup file do not hold the setting; importing a backup keeps it. Data saved without `settings` loads as before.
- [x] AC5 (TICKET-040, in the browser): on a narrow screen the neck starts scrolled to its nut when left-handed, on first render and when the setting changes in either direction.
- [x] AC6 (TICKET-040): in position mode → and ► move the window right on the screen in both orientations, with the labels "lower frets" and "higher frets" to match. Through voicings and octave roots they still mean "next".
- [x] AC7 (brief, "Done when"): `docs/USER_GUIDE.md` (Tuning, "Show", Keyboard) and `CONTEXT.md` (`Store.settings`, `Fretboard`, `TuningPicker`) match.
- [x] AC8 (brief, "Done when"): every criterion of TICKET-040 is met. `wayfinder/tickets/040-left-handed.md` has its proven boxes ticked, ends with `## Resolution` (what changed, decisions taken, manual checks still open: none) and has `status: closed`. Task 6.2 is ticked in `docs/plan.md`.
- [x] AC9: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1 (checkbox): `src/lib/TuningPicker.test.ts`. AC1 (all tabs), AC2, AC3, AC5, AC6: `e2e/lefty.spec.ts` (new), two or three tests. The right-handed click, centring and drag are already in `e2e/app.spec.ts`; do not repeat them.
  Besides `dot(…).click()`, which finds a dot by its label, click a cell by position on the Identify tab, because only that and the drag go through `cellAt()`.
- For that, let `clickCell` read the width from the SVG's `viewBox` and take an optional `lefty`. Its present callers must not change.
- AC4: `src/lib/backup.test.ts` and `src/lib/store.test.ts`; the session and the link in the browser test of AC3.
- Existing test to change: `e2e/playback.spec.ts` ("a scale loops in time, …", about line 110) presses "Next" in position mode; that button is now "higher frets". The other tests that press "Next" are on Voicings, Octaves or Practice and stay.

## Files likely touched
- `src/lib/store.svelte.ts`, `src/lib/TuningPicker.svelte`, `src/lib/Fretboard.svelte`, `src/App.svelte`, `src/lib/Progression.svelte`, `src/lib/Practice.svelte`, with their tests
- `e2e/lefty.spec.ts` (new), `e2e/fixtures.ts`, `e2e/playback.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `docs/plan.md` (only the box of task 6.2), `wayfinder/tickets/040-left-handed.md`

## Out of scope
- Other settings, a settings page, validating the stored data in `load()`.
- Turning the strings upside down; ↑ ↓ on the Progression tab; the steppers of the Progression tab, which step through lists.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.

## Notes

- Decided: the store has `isLefty()` and `setLefty()`, because four components read the unchecked setting and must read it the same way.
- Decided: the labels are "lower frets" and "higher frets" in lower case, as the brief writes them.
- Decided: `.row input` in `TuningPicker.svelte` instead of `input`, so that the stretching meant for the tuning name does not reach the checkbox.
- Existing test changed: `e2e/playback.spec.ts` "a scale loops in time, …" presses "higher frets" instead of "Next", because the button is renamed in position mode.
- Existing test changed: `src/lib/backup.test.ts` "the file holds the app, the version and the two lists only" uses `settings: { lefty: true }` instead of the made-up `{ volume: 1 }`, because AC4 is about that setting and `Store` now types the field.
- `e2e/fixtures.ts`: `clickCell` reads the width from the `viewBox` and takes an optional `lefty`; its callers are unchanged.

Test mapping (tester, r1):
- AC1: `TuningPicker.test.ts` checkbox test; `e2e/lefty.spec.ts` "the checkbox mirrors every tab, …" (tab loop).
- AC2: `e2e/lefty.spec.ts` same test (dot click, drag, fret click, `clickCell` on Identify); right-handed in `e2e/app.spec.ts`.
- AC3: `e2e/lefty.spec.ts` "the setting survives a refresh, …".
- AC4: `store.test.ts` settings tests; `backup.test.ts` two-lists-only and settings-not-read tests; `e2e/lefty.spec.ts` "the setting survives a refresh, …".
- AC5: `e2e/lefty.spec.ts` "a neck wider than the screen starts at its nut".
- AC6: `e2e/lefty.spec.ts` "the checkbox mirrors every tab, …" (tester added right-handed ► and ←, and ← / "Previous" through octave roots).
- AC7, AC8: documents read against the change (`USER_GUIDE.md`, `CONTEXT.md`, `040-left-handed.md`, `plan.md`); no automated test.
- AC9: gate `.tmp/P6-02.r1` (919 unit, 68 browser pass); changed browser tests 20/20 with `--repeat-each=5`.
