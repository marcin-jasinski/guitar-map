---
id: P4-07
title: Complete octave paths that stop early, and close TICKET-042
status: done
plan_tasks: [4.4]
decisions: [D01]
spec: []
worker: implementer
depends_on: [P4-06]
size: M
issue:
commit: cecf548
fix_rounds: 0
---
## Goal
In octave mode every scale runs through all the octaves asked for, in every preset tuning, and playback sounds exactly what is drawn. Views that are complete today do not change. As the last
ticket of the brief, this one also closes TICKET-042.

## Context
Brief: `wayfinder/tickets/042-more-scales.md`. P4-06 added the six scales.
- `src/lib/view.ts`: `octavePath(tuning, dots, anchor, octaves)` walks up from one root and changes string after three notes (`NOTES_PER_STRING`) or a reach of 4 frets (`REACH`), even when the next string's open
  note is already above the wanted pitch. It then runs through all the strings and stops.
- `usableAnchors()` offers only the roots whose path reaches the top, but offers all roots if none does. `board()` and the stepper in `src/App.svelte` read both functions.
- At 3 octaves, 48 cases of the new scales and 58 of the old ones have no complete path. Half–whole from F in standard tuning draws 9 of 25 notes, while the readout says three octaves.
- A favorite stores `display.anchor`, an index into `usableAnchors()`, so that list must not change where it works today.
- `playedPitches(tuning, cells, rootPc, whole)` turns drawn cells into the run that is played. On the whole neck that is one octave from the lowest root, as today.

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
**D01, octave path that stops early** (`docs/factory/phase-4/decisions/D01-octave-path-that-stops-early.md`)
- Decision: if any root gives a complete path under today's rule (at most 3 notes per string, reach 4), offer exactly those roots with exactly today's paths. Only if none does, use a *stretched* walk: when the
  hand rule says to leave a string, stay on it if it can play the pitch (fret 0–24) and no later string can. The stretch ignores both the note count and the reach, with no cap. Offer the roots whose stretched path is
  complete; if there are none either (custom tunings only), offer all roots, as today.

Implementation notes. `board()` and `App.svelte` need no change:
- Private `walk(tuning, dots, anchor, octaves, stretch: boolean): Set<string>`: today's `octavePath` loop with one addition. In `while (!fits(string, midi) && string + 1 < tuning.strings.length)`, when `stretch` is true,
  `break` if `string` can play `midi` and no string after it can. "Can play" means that `midi - open(s)` is within `0..LAST_FRET`. Test all later strings, not only the next one.
- Private `reaches(tuning, cells, midi): boolean`, taken from the loop in `usableAnchors`; `midi` is `anchor.midi + 12 * octaves`.
- `octavePath()` keeps its signature: the strict walk if it reaches the top, else the stretched walk. Update its doc comment.
- `usableAnchors()` keeps its signature: (1) roots whose **strict `walk`** reaches the top; (2) if none, roots whose stretched walk does; (3) if none, all. Do not filter step 1 with `octavePath()`: that would
  add roots to lists that work today and move saved anchors.

## Acceptance criteria
- [x] AC1 (D01): for every `SCALES` key, `PRESET_TUNINGS` entry, `ROOTS` entry and 1–3 octaves, and every index in `usableAnchors`, the pitches drawn are the scale's pitches from `anchor.midi` to `anchor.midi + 12 * octaves`,
      with no gap or duplicate.
- [x] AC2 (D01): half–whole from F in standard tuning, 3 octaves: 25 notes, from string index 0, fret 1, to string index 5, fret 13.
- [x] AC3 (D01): half–whole from E♭ in Open G, 3 octaves: complete, with five notes on string index 1 (frets 0, 2, 3, 5, 6). This guards against a four-note cap.
- [x] AC4 (D01): a case that is complete today keeps its anchor list and its cells, pinned as literal values taken **before** the change.
- [x] AC5 (D01): a custom tuning out of pitch order, and one with a gap of more than an octave: no crash and no duplicate pitch. Completeness is not required there.
- [x] AC6 (TICKET-042): position, octave and whole-neck views draw every new scale in every preset tuning, and playback gives exactly the drawn pitches; on the whole neck, those of one octave from the lowest root, as today.
- [x] AC7 (D01): `docs/USER_GUIDE.md`, under "Octaves", has one sentence saying that a string may take extra notes when no path within normal reach covers the chosen octaves.
- [x] AC8 (brief, "Done when"): every criterion of TICKET-042 is met. `wayfinder/tickets/042-more-scales.md` has its boxes ticked, ends with `## Resolution` (what changed, decisions taken, manual checks still open: none)
      and has `status: closed`. Task 4.4 is ticked in `docs/plan.md`.
- [x] AC9 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC6: `src/lib/view.test.ts`. All existing tests there stay unedited, "the shape stays under the hand: at most three notes per string, in reach" included.
- AC1 covers 7,344 combinations, each with several roots, and `board()` works out the root list again every time. Use `test.each` per scale so that each test stays well below Vitest's 5 s limit.
- AC4: choose a case where always stretching would add a root, such as half–whole from E in standard tuning: its open low E is not offered today, at 1, 2 or 3 octaves. Write this test first, and see it pass before `octavePath` changes.
- AC6: for each new scale, preset tuning and root, one or two windows in position mode, one octave view and the whole neck. Check that the board is not empty, holds only scale tones, and that `playedPitches` equals the distinct drawn pitches.
- AC7, AC8: read the diff.

## Files likely touched
- `src/lib/view.ts`, `src/lib/view.test.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md` (`Display`, only if it needs the new rule), `docs/plan.md` (only the box of task 4.4), `wayfinder/tickets/042-more-scales.md`

## Out of scope
- Showing low roots that are hidden today, always stretching, or a per-root fallback in `usableAnchors()`.
- Changing `NOTES_PER_STRING`, `REACH`, the readout or the octave buttons.
- In `docs/plan.md`: the phase heading and the "Done when" boxes. Other briefs.

## Notes
For the Resolution, check against the code and the Notes of P4-06, and include:
- D01, and that it also fixes 58 cases of the old scales and 4 of the arpeggios, all at 3 octaves. A fixed scale case on a preset tuning offers a single root, so the root arrows have nowhere to go there.
- The fixed list of nine for the parent scale, and the scale groups.
- Checked against the code before and after: the fix covers 28 arpeggio cases, not 4. The 4 are `sus4`; the other 24 are `7sus4`, `9sus4`, `11` and `m11`,
  added by P4-03. The Resolution gives 28. All other complete views (scales and arpeggios on presets) kept the same roots and cells.
- Decided: `CONTEXT.md` is unchanged, because `Display` does not describe how a path crosses the strings.
- No existing test was changed; new tests and imports were only added.

Test mapping (tester, round 1; `view.test.ts` = `src/lib/view.test.ts`):
- AC1: `view.test.ts` "%s is complete from every root offered, in every preset tuning" (every `SCALES` key).
- AC2: `view.test.ts` "half–whole from F in standard tuning draws all 25 notes of three octaves".
- AC3: `view.test.ts` "a string takes as many notes as the path needs, not one extra at most".
- AC4: `view.test.ts` "a view that is complete within reach keeps its roots and its path"; also a one-off comparison with HEAD (presets, roots, 1-3 octaves): 4838/4838 old-scale, 2400/2400 new-scale and 13436/13436 arpeggio views complete before are unchanged.
- AC5: `view.test.ts` "a custom tuning %s draws each pitch once, even if the path is incomplete".
- AC6: `view.test.ts` "%s is drawn in every view and preset tuning, and plays what is drawn".
- Arpeggios (D01, not an AC; added by tester): `view.test.ts` "the %s arpeggio runs through three octaves in every preset tuning". The HEAD comparison found 58 old-scale, 48 new-scale and 28 arpeggio cases incomplete before, none after.
- AC7: read in the `docs/USER_GUIDE.md` diff (under "Octaves").
- AC8: read; TICKET-042 criteria are proven by `theory.test.ts` (spellings, groups, triads), `progression.test.ts` (list of nine), `view.test.ts` (views and playback), `src/App.test.ts` (select groups).
- AC9: gate run: check, 576 unit tests and 52 browser tests pass.
