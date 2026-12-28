---
id: P4-04
title: Group the chord types in all three pickers
status: done
plan_tasks: [4.2]
decisions: []
spec: []
worker: implementer
depends_on: [P4-03]
size: S
issue:
commit: 2e7b99f
fix_rounds: 0
---
## Goal
The chord-type selects on the Chord tab, the Arpeggio tab and in the progression editor show the 33 types under six headings, in a sensible order.

## Context
Brief: `wayfinder/tickets/037-more-chords.md` ("Pickers").
- `src/lib/theory.ts`: `CHORDS`, 33 entries since P4-03. JavaScript lists integer-like keys first, so `Object.keys(CHORDS)` gives `6, 9, 11, 13, major, …`.
- `src/App.svelte`: the select labelled "Chord type" (Arpeggio) and those labelled "Chord 1 type" to "Chord 3 type" (Chord) loop over `Object.keys(CHORDS)`.
- `src/lib/Progression.svelte`: the select labelled "Quality", shown while editing, loops over `chordTypes`, which `src/lib/view.ts` exports as `Object.keys(CHORDS)`. Nothing else uses `chordTypes`.
- P4-06 groups the scale select in the same way.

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
No protocol decision.
- **Brief:** all three selects use `<optgroup>`. Store the group on the entry and derive the lists from it.
- **Scope, local choice:** groups and order:

| Group | Types |
|---|---|
| Triads | `major`, `minor`, `dim`, `aug` |
| Sevenths | `maj7`, `min7`, `dom7`, `m7♭5`, `dim7`, `mMaj7` |
| Sixth / sus / add | `6`, `m6`, `6/9`, `sus2`, `sus4`, `7sus4`, `9sus4`, `add9`, `madd9` |
| Extended | `9`, `maj9`, `m9`, `11`, `m11`, `13` |
| Altered | `maj7♯5`, `7♯5`, `7♭5`, `7♭9`, `7♯9` |
| Shell | `maj7 shell`, `dom7 shell`, `min7 shell` |

- Derived from the keys of `CHORDS`, the integer-like ones would come first in each group. A simple way round it: declare the types as an array of `[key, entry]` pairs in the order above, build `CHORDS` from it with
  `Object.fromEntries`, and derive the groups from the array. Any other way that gives this order is fine.
- Remove `chordTypes` if nothing uses it any more.

## Acceptance criteria
- [x] AC1 (TICKET-037): the Chord, Arpeggio and Progression-editor selects have the six `<optgroup>`s, named and ordered as in the table.
- [x] AC2: every `CHORDS` key is in exactly one group, and the order within each group is that of the table.
- [x] AC3: option values are the unchanged keys. The current type is shown as selected, choosing another works as before, and saved views load as before.
- [x] AC4: `docs/USER_GUIDE.md` mentions the groups. Task 4.2 is ticked in `docs/plan.md`.
- [x] AC5: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC2: `src/lib/theory.test.ts` on the derived groups, with the table's order as literal values.
- AC1, Progression: `src/lib/ProgressionTab.test.ts` if the editor can be rendered there; it opens only after a click on "Edit progression".
- AC1 (Chord, Arpeggio) and AC3: the server render of `App` shows only the Scale tab, so use one short Playwright test in `e2e/app.spec.ts` that reads the `optgroup` labels of all three selects and picks one new
  type, such as `13`, on the Chord tab. The existing browser tests that call `selectOption` must pass unchanged.
- AC4: read the diff.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/view.ts`, `src/App.svelte`, `src/lib/Progression.svelte`
- `src/lib/theory.test.ts`, `e2e/app.spec.ts`, perhaps `src/lib/ProgressionTab.test.ts`
- `docs/USER_GUIDE.md`, `docs/plan.md` (only the box of task 4.2)

## Out of scope
- New option texts for the types; a search field in the picker; the scale select (P4-06).
- In `docs/plan.md`: the phase heading and the "Done when" boxes.

## Notes

- Decided: `CHORD_GROUPS` (heading and types) is exported from `theory.ts` and `CHORDS` is built from the ordered array, because the ticket suggests it and one table then feeds all three pickers.
- Decided: `chordTypes` removed from `view.ts`; nothing uses it any more.
- Existing test changed: `theory.test.ts` 'there are 33 types, the 17 new ones as the brief lists them' also expects `group`, because the brief stores the group on the entry and the test compares whole entries.
- Side effect: the list of suffixes in the "isn't supported" warning for typed symbols follows the new order of `CHORDS`; its contents are unchanged.
- AC1 for the progression editor is covered in Playwright, not `ProgressionTab.test.ts`: the editor opens only after a click.
- Tests (round 1), AC1: `e2e/app.spec.ts` "all three chord-type pickers list the types under six headings" (all three selects: headings, values and order per group, 33 options; tightened by the tester).
- AC2: `src/lib/theory.test.ts` "the pickers list every type once, under six headings in a fixed order".
- AC3: same e2e test (values equal texts and keys, default shown selected, a choice on each tab, reload restores it on Arpeggio and Chord; the last two added by the tester).
- AC4: diff of `docs/USER_GUIDE.md` and `docs/plan.md` (box 4.2 ticked).
- AC5: full gate passed in round 1 (488 unit, 52 browser).
