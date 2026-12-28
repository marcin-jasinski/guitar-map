---
id: P5-07
title: Add the "Find the interval" quiz
status: ready
plan_tasks: [5.4]
decisions: [D03, D04]
spec: []
worker: implementer
depends_on: [P5-05, P5-06]
size: M
issue:
commit:
fix_rounds: 0
---
## Goal
A second quiz on the Practice tab shows a root and asks, for example, "Find the ♭3". The player answers by clicking the neck, or with string and fret selects and a "Check" button. A picker switches between the quizzes.

## Context
Brief: `wayfinder/tickets/039-practice-mode.md`.
- `src/lib/quiz.ts` (P5-05): questions for this quiz (root cell and interval), `answerCells` or the like, and the check with the results right, wrong and "that is the shown root".
- `src/lib/Practice.svelte` (P5-06): settings, score, status line, Next, the 700 ms timer and the focus rules, for "Name the note". Its neck has an `onPickCell` that does nothing.
- `src/lib/Fretboard.svelte`: `onPickCell(string, fret)`, by click and by Enter or Space on a dot; `showWindow` and `win` draw an outlined band and bold fret numbers. The neck always draws frets 0–24.
- `e2e/fixtures.ts` has a helper from P5-03 that clicks the neck at a string and fret.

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
- A root is shown; the question reads "Find the ♭3". Any correct cell in range counts, in any octave. Keyboard users answer with string and fret selects and a "Check" button.
- The first answer counts. A wrong answer shows the right one on the neck, then "Next"; a right one moves on after 700 ms. Changing the quiz resets the score. Results go through `role="status"`.

**D03, the shown root** (`docs/factory/phase-5/decisions/D03-shown-root-for-the-octave.md`)
- Decision: the shown root cell is never an answer, whatever the interval. Every other cell in range with the target's pitch class is correct; for `8` that is any other cell with the root's note. Picking the shown cell while the question is open is ignored, not counted as wrong: score, streak and question stay as they are, and a `role="status"` message says why.
  This holds equally for a click, for Enter or Space on the root dot, and for "Check" with the selects on the root.
- The message reads for example "That is the root. Pick another cell." It must appear on both routes, or "Check" seems broken. Keep the question itself visible.
- Once the question is answered, picking the root does nothing and shows no message.
- The drawing of the right answer uses the same helper as the check.
- `docs/USER_GUIDE.md`: say that the shown root does not count and that for `8` the player picks another place with its note.

**D04, clicks outside the range** (`docs/factory/phase-5/decisions/D04-clicks-outside-the-range.md`)
- Decision: ignore a click on a fret outside the chosen range. The question stays open, and the score, the streak and the status message do not change. Mark the range on the neck with the existing window band.
- Pass `showWindow={true}` and `win={{ startFret: 0, width: maxFret + 1 }}`, where `maxFret` is 4, 12 or 24. Never pass or change App's shared `win`.
- The `onPickCell` handler returns before any scoring when `fret > maxFret`. The question is not locked.
- The fret select lists `0..maxFret`.
- `docs/USER_GUIDE.md`: one line saying that the highlighted frets are the range and that clicks beyond them do nothing.

**Scope, local choices**
- After a wrong answer the neck shows every correct cell in range, together with the root.
- The natural-notes switch is hidden in this quiz. The string select uses guitarist numbers, string 1 being the highest.
- The selects keep their values from question to question and go back to a valid cell when the range or the tuning changes.
- After a wrong answer, focus Next; after Next, focus the string select. Use `preventScroll`.
- The root dot shows its note name and the role `root`. Pressing dots makes no sound.

## Acceptance criteria
- [ ] AC1 (TICKET-039): a picker offers "Name the note" and "Find the interval". Changing the quiz starts a new question, resets score and streak, and clears a pending timer.
- [ ] AC2 (TICKET-039): the quiz shows one root and "Find the …"; a click on any correct cell in range, in any octave, counts as right and moves on after 700 ms.
- [ ] AC3 (TICKET-039): a wrong answer shows the correct cells on the neck and offers Next. Further clicks and "Check" change nothing.
- [ ] AC4 (D03): picking the shown root by click, by Enter on its dot or by "Check" gives the message and leaves score, streak and question unchanged. An answer after it counts.
- [ ] AC5 (D04): the neck marks the range. A click beyond it changes neither score nor status and shows no Next; an answer in range then counts.
- [ ] AC6 (TICKET-039, in the browser): the quiz can be completed from the keyboard with the selects, "Check" and Enter for Next. The selects offer only strings of the tuning and frets in range.
- [ ] AC7: the unanswered neck draws the root only, so the answer is not in the markup.
- [ ] AC8: `docs/USER_GUIDE.md` describes the quiz with the two lines from D03 and D04. `CONTEXT.md` matches.
- [ ] AC9: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC5 (band), AC6 (options), AC7: server render, `src/lib/Practice.test.ts`; let a prop or a small child component choose the quiz, if that keeps the test simple.
- The rules behind AC2–AC4 are tested in `src/lib/quiz.test.ts` (P5-05); add there only what is missing.
- AC1–AC6: one Playwright test in `e2e/practice.spec.ts`. The test reads the root's string and fret from its label and the interval from the question, and works out the cells itself. With the keyboard: "Check" on the root (message, score unchanged), a wrong cell, Enter for Next.
  With the mouse: a click beyond the range (score unchanged, no Next), then a right cell. If chance could make the test ambiguous, replace `Math.random` in the page with a fixed sequence.
- AC8: read the diff.

## Files likely touched
- `src/lib/Practice.svelte`, `src/lib/Practice.test.ts`, `e2e/practice.spec.ts`, `docs/USER_GUIDE.md`, `CONTEXT.md`
- `src/lib/quiz.ts`, `src/lib/quiz.test.ts` only for gaps

## Out of scope
- A hint for clicks beyond the range (rejected in D04), sound in this quiz, "Hear the interval" (P5-08).
- Drawing only the frets in range; asking for all correct cells.
- Ticking task 5.4 in `docs/plan.md`; P5-08 does that.

## Notes
Risk named in D04: an ignored click may look like a broken app. If that shows on screen, note it here; do not add the hint.
- From P5-06 (note by the orchestrator): the question and the result share one `role="status"` line on the Practice tab, so a rule here that keeps the question visible needs the question shown elsewhere too.
