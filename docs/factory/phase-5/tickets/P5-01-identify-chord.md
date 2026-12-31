---
id: P5-01
title: Name a set of notes with a pure identifyChord
status: done
plan_tasks: [5.1]
decisions: [D01, D02]
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: 7affddc
fix_rounds: 0
---
## Goal
A pure function gives the chord names that fit a set of sounding notes, best first, and a second one does the same for frets in a tuning. Nothing is visible in the app yet; the Identify tab (P5-03, P5-04) uses both.

## Context
Brief: `wayfinder/tickets/036-chord-identifier.md` ("Matching").
- `src/lib/theory.ts`: `CHORDS` (33 types: `intervals`, `letterSteps`, `suffix`, `group`), `CHORD_GROUPS` (the types under their headings in declared order; the shells are under `'Shell'`), `notePc`, `chordSymbol(root, type, bass?)`,
  `bassOptions`, `fretMidi(tuning, string, fret)` (throws if the string does not exist), `PRESET_TUNINGS` (Standard is first; `DADGAD` is in it).
- `ChordSlot` in `src/lib/store.svelte.ts` is `{ root; type; bass? }`, so a match without `omits` can be used as a slot.
- `src/lib/identify.ts` does not exist. It may import only `theory.ts`, because `store.svelte.ts` will import it.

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
**Brief, matching rules**
- `identifyChord(midis: number[]): Match[]` with `Match = { root: string; type: string; bass?: number; omits: string[] }`.
- Try the 12 roots `C C♯ D E♭ E F F♯ G A♭ A B♭ B` against every `CHORDS` entry except the shells.
- A match is either exact, or lacks only a perfect 5th (`omits: ['5']`) in a chord of 4 or more tones. `omits` is `[]` for an exact match. The perfect 5th is the interval of 7 semitones; a `♭5` or `♯5` may not be missing.
- The lowest note by pitch, not by string, is the bass. If it is not the root, `bass` is its distance above the root in semitones (1–11); otherwise there is no `bass` field.
- If the lowest note's pitch class sounds nowhere else, also try the remaining notes as a chord over that foreign bass, exact matches only. The same pitch on a second string counts as sounding elsewhere.
- Rank: exact with root in bass; exact inversion; no-5th with root in bass; no-5th inversion; foreign bass. Return at most 6, with no duplicates.

**D02, order of ties** (`docs/factory/phase-5/decisions/D02-chords-order-for-ties.md`)
- Decision: matches of the same rank go by the declared picker order of the chord types, read from the exported `CHORD_GROUPS` without its `Shell` group, and then by root order. Do not use the key order of the `CHORDS` object, where `6`, `9`, `11` and `13` come first, and do not change `theory.ts`.
- `const TYPES = CHORD_GROUPS.filter(({ label }) => label !== 'Shell').flatMap(({ types }) => types);` with a comment that TICKET-036's "`CHORDS` order" is the declared picker order.
- Looping over types outside and roots inside, followed by a stable sort on rank, gives the order. Apply the limit of 6 after sorting.

**D01, the part for this file** (`docs/factory/phase-5/decisions/D01-name-of-identify-content.md`)
- Add `identifyFrets(tuning: Tuning, frets: (number | null)[]): Match[]`. It skips `null` and any index `>= tuning.strings.length`, maps the rest with `fretMidi`, returns `[]` for fewer than 3 different pitch classes, and otherwise returns `identifyChord(midis)`.
- The tab and the saved names will both use it, so that they cannot disagree. The rest of D01 is in P5-03 and P5-04.

## Acceptance criteria
- [x] AC1 (TICKET-036): in standard tuning the best match of `x-3-2-0-1-0` is C, of `0-3-2-0-1-0` C/E, of `x-0-2-0-1-0` Am7, and of `3-x-3-4-x-x` G7 with `omits: ['5']`.
- [x] AC2 (TICKET-036): notes C E G A with C lowest give C6 first, and also list Am7/C.
- [x] AC3 (TICKET-036): notes F below C E G give a C-over-F match (`root: 'C'`, `type: 'major'`, `bass: 5`).
- [x] AC4 (TICKET-036): C E G♯ gives C+, E+ and A♭+, and C°7 gives the diminished sevenths on C, E♭, F♯ and A; neither list holds a duplicate, and the root in the bass comes first.
- [x] AC5 (TICKET-036): `x-3-2-0-1-0` in DADGAD is named by its sounding notes, C9, not C.
- [x] AC6 (TICKET-036): adding a `CHORDS` entry needs no change in `identify.ts`: no chord type is named there, and for every type outside `Shell` its full set of tones on C, with C lowest, lists that type on C.
- [x] AC7 (D02): E G A C with E lowest lists Am7/E before C6/E. No match ever has a shell type.
- [x] AC8 (TICKET-036): the ranks follow the brief's order, and no input gives more than 6 matches. Input order and repeated notes do not change the result. An empty list gives `[]`.
- [x] AC9 (D01): `identifyFrets` gives `[]` for all muted and for fewer than 3 different notes, and does not throw for 6 frets on a 4-string tuning.
- [x] AC10: the module map in `CONTEXT.md` names `identify.ts`, and so does the layout table in `README.md`. Task 5.1 is ticked in `docs/plan.md`.
- [x] AC11: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC9: Vitest, `src/lib/identify.test.ts` (new). Compare through `chordSymbol(m.root, m.type, m.bass)` where that reads better, plus `omits`. AC6 loops over `CHORD_GROUPS`.
- AC10: read the diff. No browser test.

## Files likely touched
- `src/lib/identify.ts` (new), `src/lib/identify.test.ts` (new), `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 5.1)

## Out of scope
- The Identify tab, its content kind, and any change in `theory.ts`, `store.svelte.ts` or `view.ts`.
- Other missing tones than the 5th, no-5th chords over a foreign bass, enharmonic variants of the roots.
- Respelling odd bass names such as E♭°7/D𝄫: they follow the existing rule of TICKET-030.
- In `docs/plan.md`: the phase heading and the "Done when" boxes.

## Notes
For the Resolution of TICKET-036 (written in P5-04): the reading of "`CHORDS` order" (D02).
Decided: doubling a lone lowest note does remove its foreign-bass matches (F F C E G has no C/F), because the brief's "sounds nowhere else" rule is more specific than AC8's "repeated notes do not change the result"; every other repeat changes nothing.

AC → test mapping (tester, round 1; `src/lib/identify.test.ts`, "added" = written by the tester):
- AC1: "names %s in standard tuning" (4 cases, `omits` included)
- AC2: "C E G A is C6, and also Am7/C"
- AC3: "F below C E G is C over F"; "a lowest note that sounds again is not a foreign bass"
- AC4: "symmetrical chords give each of their names once, root in the bass first"
- AC5: "names the same shape in DADGAD by its sounding notes"
- AC6: "finds %s from its full set of tones" (loops `CHORD_GROUPS`); no chord type named in `identify.ts` (read)
- AC7: "ties go by the declared picker order: Am7/E before C6/E"; "within a rank, goes by the declared picker order of the types, then by root" (added); "never gives more than 6 matches, a duplicate or a shell"
- AC8: "ranks exact, inversion, no 5th, no-5th inversion, foreign bass"; "never gives more than 6 matches, ..."; "input order and repeated notes do not matter"; "no notes, no names"; "takes the lowest note by pitch, not by string, as the bass" (added). No input gives more than 5 matches with the current `CHORDS`, so the cap of 6 itself is never reached.
- AC9: "gives nothing for fewer than 3 different notes"; "skips frets the tuning has no string for"
- AC10: diff read (`CONTEXT.md` module map, `README.md` layout table, task 5.1 ticked in `docs/plan.md`)
- AC11: gate passed (check, 650 unit, 56 e2e)
