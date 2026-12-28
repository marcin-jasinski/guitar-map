---
id: P4-09
title: Switch the scale's chord chips between triads and 7ths
status: ready
plan_tasks: [4.5]
decisions: []
spec: []
worker: implementer
depends_on: [P4-08]
size: M
issue:
commit:
fix_rounds: 0
---
## Goal
On the Scale tab a *Triads / 7ths* switch changes the degree chips. With 7ths on, a selected degree highlights four notes, the 7th in its own colour. The choice is saved with the view, and old favorites load with triads.

## Context
Brief: `wayfinder/tickets/038-chord-scale-links.md` (section 1).
- `src/lib/theory.ts`: `diatonicChords(root, scale, size: 3 | 4)` (P4-08) gives degree, numeral, symbol, root, type and notes; `[]` unless the scale has 7 notes.
- `src/App.svelte`: `triads` feeds the chips under the heading "Diatonic triads"; `selectDegree()` toggles `content.degree`; "Clear triad" shows while a degree is selected. The legend shows "7th" only
  when no degree is selected, because a triad has none.
- `src/lib/view.ts`: `noteMap()` fades the scale and re-colours the notes of the selected triad by role.
- `src/lib/store.svelte.ts`: the scale variant of `Content` is `{ kind, root, scale, degree }`. `parseContent()` copies known fields only, so a new field is lost until it is added there. It guards favorites, the session, share links and backups.
- `src/lib/backup.ts`: `viewKey` compares views as the JSON of the parsed snapshot, so an old favorite must not gain a field.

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
No protocol decision; these come from the brief and the scope.
- **Brief:** the switch stands above the degree chips. The choice is stored as `sevenths?: boolean` on the scale content.
- **Scope, storage:** absent means triads, and stays absent when parsed. A value that is not a boolean makes the snapshot invalid. The switch stores "off" as absent (remove the key), so a view that was switched there and back equals the old one.
- **Scope, local choices:** switching keeps the selected degree. A scale opened from a progression ("Solo on") starts with triads, which needs no code. Choosing another scale keeps the switch and clears the degree, as today.
- The heading stays "Diatonic triads" with triads and reads "Diatonic 7ths" with 7ths. "Clear triad" reads "Clear 7th" with 7ths.
- Build the switch like the other two-way controls: `<div class="seg" role="group" aria-label="…">` with `aria-pressed` buttons, *Triads* and *7ths*. It is hidden with the chips when the scale does not have 7 notes.

## Acceptance criteria
- [ ] AC1 (TICKET-038): the Scale tab has a Triads / 7ths switch above the chips for 7-note scales, with Triads chosen to begin with. With 7ths, C major's chips read `Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7` with their symbols.
- [ ] AC2 (TICKET-038): with 7ths on, a selected degree highlights four notes; the 7th has the 7th's role colour, and the other scale tones are faded. With triads, three notes are highlighted as today.
- [ ] AC3: the legend shows "7th" while a degree is selected with 7ths on, and hides it while a triad is selected, as today.
- [ ] AC4: switching keeps the selected degree.
- [ ] AC5 (TICKET-038): old scale favorites load with triads: a scale content without `sevenths` parses to one without it. `true` and `false` are accepted; any other value, `null` included, makes the snapshot invalid.
- [ ] AC6: the choice survives a refresh, a favorite, a share link and a backup. A view switched to 7ths and back to triads is stored as if it had never been switched.
- [ ] AC7: `docs/USER_GUIDE.md` (Scale tab) describes the switch. `CONTEXT.md` (`Content`) names the optional field. Task 4.5 is ticked in `docs/plan.md`.
- [ ] AC8: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC2: `src/lib/view.test.ts` (`noteMap`). The existing "selecting a degree fades the rest…" test stays unedited.
- AC5: `src/lib/store.test.ts`, in its tables of valid and invalid snapshots. AC6 for links and backups: a scale view with `sevenths: true` in the round trips of `src/lib/share.test.ts` and `src/lib/backup.test.ts`. If a count there
  changes because the sample gained an entry, name the test in Notes.
- AC1, the default: `src/App.test.ts`; its "Diatonic triads" assertion stays.
- AC1, AC3, AC4 and the refresh of AC6: one Playwright test in `e2e/app.spec.ts`: select V, switch to 7ths, check the chip `V7 G7`, that it is still pressed, and the legend; refresh; switch back, and check that the stored session has no `sevenths`.
  The file has a `session()` helper. "a refresh brings back a scale with its triad and the whole neck" must pass unchanged.
- AC7: read the diff.

## Files likely touched
- `src/App.svelte`, `src/lib/view.ts`, `src/lib/store.svelte.ts`
- `src/lib/view.test.ts`, `src/lib/store.test.ts`, `src/lib/share.test.ts`, `src/lib/backup.test.ts`, `src/App.test.ts`, `e2e/app.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `docs/plan.md` (only the box of task 4.5)

## Out of scope
- Buttons that open the chord elsewhere (P4-10); 7ths in the view's title or favorite names.
- `numeralOf()` and the Progression tab.
- In `docs/plan.md`: the phase heading and the "Done when" boxes.

## Notes
