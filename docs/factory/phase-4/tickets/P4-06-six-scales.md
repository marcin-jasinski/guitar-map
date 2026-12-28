---
id: P4-06
title: Add six scales and group the scale picker, with parent-scale inference unchanged
status: done
plan_tasks: [4.4]
decisions: []
spec: []
worker: implementer
depends_on: [P4-04]
size: M
issue:
commit: 6e45e09
fix_rounds: 0
---
## Goal
The Scale tab offers 18 scales under four headings. The parent scale that the Progression tab names is chosen from the same nine scales as before.

## Context
Brief: `wayfinder/tickets/042-more-scales.md`.
- `src/lib/theory.ts`: `SCALES` has 12 entries. `diatonicTriads()` returns triads for any 7-note scale and `[]` for the others, so the triad chips need no new rule.
- `src/lib/progression.ts`: `inferParent()` loops over all of `SCALES` and skips those without 7 notes. Two of the new scales have 7 notes and would join silently. A tie goes to the scale declared first.
- `src/App.svelte`: the select labelled "Scale" loops over `Object.keys(SCALES)`.
- P4-04 stores a group on each chord entry and derives the `<optgroup>` lists from it. Reuse that code where it is simple.
- P4-07 then fixes octave paths that stop early, proves every view in every tuning, and closes the brief.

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
No protocol decision; these come from the brief.

Append to `SCALES`, after the existing entries and in this order:

| Key | Intervals | Letter steps |
|---|---|---|
| `Major blues` | 0 2 3 4 7 9 | 0 1 2 2 4 5 |
| `Phrygian dominant` | 0 1 4 5 7 8 10 | 0 1 2 3 4 5 6 |
| `Altered (super Locrian)` | 0 1 3 4 6 8 10 | 0 1 2 3 4 5 6 |
| `Whole tone` | 0 2 4 6 8 10 | 0 1 2 3 4 6 |
| `Diminished (whole–half)` | 0 2 3 5 6 8 9 11 | 0 1 2 3 4 5 5 6 |
| `Diminished (half–whole)` | 0 1 3 4 6 7 9 10 | 0 1 2 2 3 4 5 6 |

The dash in the two diminished names is an en dash (`–`).

- Restrict `inferParent()` to an explicit list of the nine scales it uses today, in today's `SCALES` order, because that order breaks ties: `Major (Ionian)`, `Dorian`, `Phrygian`, `Lydian`, `Mixolydian`,
  `Natural minor (Aeolian)`, `Locrian`, `Harmonic minor`, `Melodic minor (asc.)`.
- The altered scale keeps one letter per degree (C altered has F♭), like every 7-note scale here.
- Groups of the select:

| Group | Scales |
|---|---|
| Major modes | Ionian, Dorian, Phrygian, Lydian, Mixolydian, Locrian |
| Minor | Natural, Harmonic, Melodic |
| Pentatonic and blues | Minor pentatonic, Major pentatonic, Minor blues, Major blues |
| Dominant and symmetric | the other five new scales |

## Acceptance criteria
- [x] AC1 (TICKET-042): the six scales are in `SCALES` as in the table, after the existing ones. C major blues = C D E♭ E G A; C whole tone = C D E F♯ G♯ B♭; C half–whole = C D♭ E♭ E F♯ G A B♭;
      C whole–half = C D E♭ F G♭ A♭ A B; E Phrygian dominant = E F G♯ A B C D. C altered has F♭.
- [x] AC2 (TICKET-042): all existing inference tests pass unedited, and a test pins the list of nine, in order.
- [x] AC3: a progression that Phrygian dominant would fit best, such as I and ♭II, both major, still gets one of the nine.
- [x] AC4 (TICKET-042): Phrygian dominant triads are major, major, dim, minor, dim, aug, minor.
- [x] AC5: the triad chips appear for the two new 7-note scales, and are hidden for the other four.
- [x] AC6 (TICKET-042): every `SCALES` key appears in exactly one group of the select, grouped as above. Option values are the unchanged keys.
- [x] AC7: `docs/USER_GUIDE.md` names the new scales and groups. `CONTEXT.md` says that the parent scale comes from a fixed list of nine.
- [x] AC8: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC4, AC5 (through `diatonicTriads`): `src/lib/theory.test.ts`. The existing test "one letter per degree in every 7-note scale, from every root" covers the two new 7-note scales as it is.
- AC2, AC3: `src/lib/progression.test.ts`.
- AC6: `theory.test.ts` for the groups; `src/App.test.ts` for the select, because the server render shows the Scale tab: four `optgroup`s, and each key once as an option value.
- AC7: read the diff. No new browser test.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/progression.ts`, `src/App.svelte`
- `src/lib/theory.test.ts`, `src/lib/progression.test.ts`, `src/App.test.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`

## Out of scope
- Exotic scales, a scale editor, the other modes of harmonic and melodic minor.
- Triad chips for scales without 7 notes; modal names for the new scales in `MODAL_NAME`.
- `octavePath()` and `usableAnchors()`: a three-octave path of a new scale may still stop early here. P4-07 fixes that.
- Closing TICKET-042 and ticking task 4.4 in `docs/plan.md`: P4-07 does both.

## Notes
- Decided: the grouping code of `CHORD_GROUPS` moved into a private helper `grouped()`, which `SCALE_GROUPS` also uses, because both derive the same shape from a stored `group`.
- Decided: the list of nine is exported from `progression.ts` as `PARENT_SCALES`, so that a test can pin it.
- No existing test was changed; new tests and imports were only added.
- Tests (round 1, PASS):
  - AC1: theory.test.ts, "the six scales of TICKET-042" (spellings; order and groups).
  - AC2: progression.test.ts, "the parent scale comes from a fixed list of nine"; the earlier inference tests are unedited.
  - AC3: progression.test.ts, "I ♭II → C Ionian".
  - AC4: theory.test.ts, "of the TICKET-042 scales, only the two with 7 notes have triads".
  - AC5: same test, through diatonicTriads; App.svelte shows the chips only when it is non-empty.
  - AC6: theory.test.ts group test; App.test.ts "the scale select lists every scale once" (tester added per-heading membership).
  - AC7: read the diff. CONTEXT.md names the list of nine; USER_GUIDE.md names the headings, with Major blues covered by "minor and major of each".
  - AC8: gate, 542 unit and 52 browser tests passed, check clean.

### Deferred findings
- standards/S1 nit 0.8 src/lib/progression.test.ts:111: Comments in the existing inference tests still say the tie-break comes from the declaration order of `SCALES` and that reordering `SCALES` flips the result, which the change made false.
