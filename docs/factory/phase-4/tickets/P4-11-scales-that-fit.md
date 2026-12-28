---
id: P4-11
title: List the scales that fit a chord, and close TICKET-038
status: done
plan_tasks: [4.7]
decisions: []
spec: []
worker: implementer
depends_on: [P4-06, P4-08, P4-09, P4-10]
size: M
issue:
commit: 3862178
fix_rounds: 0
---
## Goal
The Chord tab with one chord, and the Arpeggio tab, list the scales that hold all the chord's tones. Each entry opens its scale on the Scale tab. As the last ticket of the brief, this one also closes TICKET-038.

## Context
Brief: `wayfinder/tickets/038-chord-scale-links.md` (section 3).
- `src/lib/theory.ts`: `SCALES` (18 since P4-06), `CHORDS` (33 since P4-03), `menuRoot(name)` or the like (P4-10), which maps any spelled root to one in `ROOTS`.
- `src/App.svelte`: the sidebar of the Chord tab (`slots`, `oneChord`) and of the Arpeggio tab. `openContent(c)` stops playback, parks the current content and switches tab.
- A chord slot can hold a root such as C♭ or E𝄫, sent from the Progression tab with its spelling. `parseContent()` in `src/lib/store.svelte.ts` accepts only `ROOTS` for a scale: without the mapping the root select would be blank,
  and the session and share links would be refused.

**Rules that bind this ticket**
- The brief named above is the project owner's settled decision; it beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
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
No protocol decision; these come from the brief and the answered questions.
- **Brief:** a pure `scalesFor(root, type)` in `theory.ts` returns every `SCALES` key which, from the chord's own root, contains all its tones, in `SCALES` order. A slash bass is ignored. Each entry opens the Scale tab. If none fits, say so. Show the first 5 with "Show all".
- **Q09:** "all its tones" includes the optional ones; `optional` is about shapes only. So the altered scale, which has no natural 5th, does not fit `7♯9` or `7♭9`. Compare pitch classes or intervals, never spelled names.
- **Q07:** the scale opens on the chord's root mapped into `ROOTS`, for example C♭ → B.
- **Scope, local choices:** "Show all" closes again when the chord changes. It appears only if more than 5 fit. A scale opened from a chord starts with triads (no `sevenths`) and no degree selected.
- Put the list in a small component, such as `src/lib/ScalesThatFit.svelte` with `root`, `type` and a callback, so that both tabs share it and the server render can test it. With `{#key}` on root and type the expanded state resets by itself.

## Acceptance criteria
- [x] AC1 (TICKET-038): `scalesFor('C', 'dom7')` includes `Mixolydian` and excludes `Major (Ionian)`; `scalesFor('C', 'maj7')` includes `Major (Ionian)` and `Lydian`. Results are in `SCALES` order.
- [x] AC2 (Q09): `7♯9` fits only `Diminished (half–whole)`; `Altered (super Locrian)` fits `7♯5`, `7♭5` and `dom7 shell`, but neither `7♯9` nor `7♭9`; `maj7♯5` fits none.
- [x] AC3 (TICKET-038): the list "Scales that fit" shows on the Chord tab with one chord and on the Arpeggio tab. It is absent with two or three chords. A slash bass does not change it.
- [x] AC4 (TICKET-038): at most 5 entries show at first, with "Show all" if there are more; it then shows every entry. Changing the chord goes back to 5.
- [x] AC5 (TICKET-038): if no scale fits, the list says so.
- [x] AC6 (TICKET-038): an entry opens the Scale tab with that scale on the chord's root, with triads and no degree selected. The chord is still there when the player goes back.
- [x] AC7 (Q07): from a chord whose root is not in `ROOTS`, the scale opens on the enharmonic root in `ROOTS`.
- [x] AC8: `docs/USER_GUIDE.md` (Chord and Arpeggio tabs) describes the list. The module map in `CONTEXT.md` names a new component. `README.md` still matches.
- [x] AC9 (brief, "Done when"): every criterion of TICKET-038 is met. `wayfinder/tickets/038-chord-scale-links.md` has its proven boxes ticked, ends with `## Resolution` (what changed, decisions taken, manual checks still open: none) and has
      `status: closed`. Task 4.7 is ticked in `docs/plan.md`.
- [x] AC10 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2: `src/lib/theory.test.ts`.
- AC4 (first 5 and the button), AC5, AC7: a server-render test of the component, `src/lib/ScalesThatFit.test.ts` (new). C major fits 7 scales, `dom7` fits 3 and `maj7♯5` none. If the mapping happens in `App.svelte`, cover AC7 in the browser test or through `menuRoot`'s
  tests plus the diff.
- AC3, AC4 (expand and collapse), AC6: one Playwright test in `e2e/app.spec.ts`: C major on the Chord tab, "Show all", another chord type closes it, open a scale, go back to the chord; a second chord hides the list; the list is on the Arpeggio tab.
- AC8, AC9: read the diff.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/theory.test.ts`, `src/App.svelte`
- `src/lib/ScalesThatFit.svelte` (new), `src/lib/ScalesThatFit.test.ts` (new), `e2e/app.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 4.7), `wayfinder/tickets/038-chord-scale-links.md`

## Out of scope
- Scales from other roots, ranking by style, partial matches ("almost fits").
- The Progression tab, its parent-scale logic and its links.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those. Other briefs.

## Notes
For the Resolution, check against the code and the Notes of P4-08 to P4-10, and include:
- D02 (`docs/factory/phase-4/decisions/`): with nothing parked, "Add to overlay" starts the overlay with the new chord alone.
- Numerals of sevenths outside C major (`iMaj7`, `IIImaj7♯5`, `vii°7`), and roots mapped into `ROOTS` in both directions.
- Players may expect the altered scale over `7♯9`; it is not listed because it lacks the natural 5th that the chord type holds.
- "Off" is stored as an absent `sevenths`, so old favorites and backups still match.
- Decided: each entry names the root the scale opens on (`B Mixolydian` for C♭7), because the mapped root is then no surprise.
- Decided: the button reads "Show all 7", with the number of scales, and goes away once pressed; the empty list reads "No scale here holds every note of this chord."
- No existing test was changed. Looked at on screen at 1600 and 390 px: nothing overflows.

AC to test mapping (tester, round 1):
- AC1: `theory.test.ts` "dom7 and maj7", "the root changes nothing, and results keep the order of SCALES".
- AC2: `theory.test.ts` "every tone counts, the optional 5th too".
- AC3: `app.spec.ts` "the scales that fit a chord are listed, and one opens on the Scale tab" (tester added a bass that is not a chord tone).
- AC4: `ScalesThatFit.test.ts` (first 5, "Show all", exactly five); same e2e for expand and reset by type (tester added reset by root alone).
- AC5: `ScalesThatFit.test.ts` "a chord that no scale fits says so".
- AC6: same e2e (tester added the return to the arpeggio).
- AC7: `ScalesThatFit.test.ts` "a root outside the root menu ..."; same e2e (C♭7 opens B Mixolydian).
- AC8, AC9: diff read. TICKET-038 criteria: `theory.test.ts` "diatonic chords", "menu roots", "scales that fit"; `store.test.ts` round-trips and absent `sevenths`; `app.spec.ts` 7ths, "Add to overlay" and E♯° tests.
- AC10: gate run: check clean, 600 unit, 56 browser passed; the changed e2e test passed 8 of 8 repeats.
