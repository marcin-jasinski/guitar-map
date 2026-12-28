---
id: P5-05
title: Generate and score quiz questions in a pure quiz.ts
status: done
plan_tasks: [5.3]
decisions: [D03, D04]
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: 75ce4ac
fix_rounds: 0
---
## Goal
A pure module makes the questions of the three practice quizzes in any tuning, checks the answers and keeps the score. Nothing is visible in the app yet; `Practice.svelte` (P5-06 to P5-08) uses it.

## Context
Brief: `wayfinder/tickets/039-practice-mode.md`.
- `src/lib/quiz.ts` does not exist. `src/lib/theory.ts` has `fretMidi(tuning, string, fret)`, `Tuning`, `LAST_FRET` (24), `PRESET_TUNINGS` and `pitchFromMidi`. String index 0 is the lowest string.

| Quiz | Question | Answer |
|---|---|---|
| **Name the note** | One cell | One of 12 notes |
| **Find the interval** | A root cell and an interval | A cell in range with the target's pitch class |
| **Hear the interval** | A low note and a higher one | One of 12 intervals |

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
**Brief**
- The logic takes an injected `rng: () => number`. Settings: fret range 0–4, 0–12 or 0–24 (default 0–12), and natural notes only, for "Name the note".
- Intervals are ♭2 to the octave: `♭2 2 ♭3 3 4 ♭5 5 ♭6 6 ♭7 7 8`, so 1 to 12 semitones. In "Hear the interval" the second note is always higher.
- Note buttons read `C`, `C♯/D♭` and so on; compare pitch classes, never names.
- No question repeats immediately. The first answer counts. Score: correct / total and current streak.

**D03, the shown root** (`docs/factory/phase-5/decisions/D03-shown-root-for-the-octave.md`)
- Decision: in "Find the interval" the shown root cell is never an answer, whatever the interval. Every other cell in range with the target's pitch class is correct, so for `8` that is any other cell with the root's note, unisons on other strings included. Ask for `8` only when such a cell exists.
  Picking the shown cell while the question is open is ignored, not counted as wrong: score, streak and question stay as they are.
- One pure helper, such as `answerCells(tuning, root, semitones, lastFret)`: cells in range where `fretMidi % 12 === (rootMidi + semitones) % 12`, minus the root cell (compare string and fret). The generator, the check and the drawing of the right answer all use it.
- The check has three results, such as `'right' | 'wrong' | 'shown'`. `'shown'` changes no state of the quiz.
- Generator: pick a root cell, keep the intervals whose `answerCells` is not empty and that do not repeat the last question, then pick one. No unbounded retry loop.

**D04, clicks outside the range** (`docs/factory/phase-5/decisions/D04-clicks-outside-the-range.md`)
- Decision: a click on a fret outside the chosen range is ignored. The component does that before any scoring (P5-07); `quiz.ts` needs no third "outside" result.
- The generator counts only cells in range for "at least one correct cell".

**Scope, local choices**
- A question is the same as the last one if it has the same cell ("Name the note"), the same root cell and interval ("Find the interval") or the same two pitches ("Hear the interval").
- "Hear the interval" picks two cells that both lie in the fret range, so that a wrong answer can be shown on the neck.
- Filter the candidates, then pick once; never draw again until something fits.
- Keep the round in the pure module too: question, result and score, with an answer function that returns the same state once a question is answered. Then the component holds no rules.

## Acceptance criteria
- [x] AC1 (TICKET-039): with a seeded rng, 500 questions of each kind are in range, answerable and never repeat back to back, in standard, DADGAD, 4-string and 8-string tunings, for each of the three fret ranges.
- [x] AC2 (TICKET-039): natural-notes-only never asks for an accidental.
- [x] AC3 (TICKET-039): the first answer decides the score; further answers to the same question change neither score, streak nor result.
- [x] AC4 (TICKET-039): a right answer adds to correct, total and streak; a wrong one adds to total only and sets the streak to 0.
- [x] AC5 (TICKET-039): any octave of the target is right in "Find the interval". In "Hear the interval" the second note is 1 to 12 semitones above the first.
- [x] AC6 (D03): picking the root gives `'shown'` for `8` and for another interval and leaves score, streak and question unchanged; a right answer after it still scores. For `8`, a unison on another string and an octave are both right.
- [x] AC7 (D03): in E A D G at frets 0–4 with the root on the A string at fret 3, `8` is not among the intervals on offer. A one-string tuning at 0–4 still gives questions, never `8`.
- [x] AC8 (TICKET-039): there are 12 note labels, by pitch class (`C`, `C♯/D♭`, …, `B`), and 12 interval labels, by semitones.
- [x] AC9: the module map in `CONTEXT.md` and the layout table in `README.md` name `quiz.ts`. Task 5.3 is ticked in `docs/plan.md`.
- [x] AC10: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC8: Vitest, `src/lib/quiz.test.ts` (new), with a small seeded generator written in the test, so that failures repeat. For "Find the interval" the 500-question test also asserts that `answerCells` is not empty and omits the root. Run it as well with an rng that always gives 0 and one just below 1.
- AC9: read the diff. No browser test.

## Files likely touched
- `src/lib/quiz.ts` (new), `src/lib/quiz.test.ts` (new), `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 5.3)

## Out of scope
- `Practice.svelte`, sound, timers, focus and keys. Any change in `theory.ts`.
- Weighting questions by past mistakes, chord-quality or timed quizzes, statistics (TICKET-039).

## Notes
For the Resolution of TICKET-039 (written in P5-08): D03 and D04.
- Decided: a `Round` carries its `Setup` (quiz, tuning, last fret, naturals only), because the check then needs only the round and the answer.
- Decided: a "Hear the interval" question holds its two pitches beside its cells, because after a tuning change its old cells may name a string that is gone.
- Decided: `checkAnswer` is exported beside `answerRound`, because `answerRound` returns the same round for the shown root and P5-07 needs `'shown'` for its message.

AC → test mapping (tester, round 1; tests in `src/lib/quiz.test.ts`):
- AC1: `500 questions (TICKET-039)`; added `every question asked has an answer that is judged right`, `the two pitches heard do not repeat after a change of tuning`.
- AC2: `500 questions` > `name, naturals only: true`.
- AC3: `only the first answer counts`.
- AC4: `a right answer adds to correct, total and streak`, `a wrong answer adds to total only and ends the streak`.
- AC5: `any octave of the target is right in "Find the interval"`, `500 questions` > `hear`; added `"Find the interval" takes exactly the cells in range ...`.
- AC6: `the shown root (TICKET-039, D03)` > `is no answer for ...`, `for 8, a unison ...`.
- AC7: `8 is not on offer where the root is the only cell with its note`, `one string at frets 0–4 still gives questions, never 8`.
- AC8: `the 12 note labels go by pitch class ...`.
- AC9: diff read: `CONTEXT.md`, `README.md` name `quiz.ts`; task 5.3 ticked in `docs/plan.md`.
- AC10: gate passed (check, 885 unit, 60 e2e).
