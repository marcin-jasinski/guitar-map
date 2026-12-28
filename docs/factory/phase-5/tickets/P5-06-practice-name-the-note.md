---
id: P5-06
title: Add the Practice tab with "Name the note"
status: done
plan_tasks: [5.4]
decisions: []
spec: []
worker: implementer
depends_on: [P5-03, P5-05]
size: L
issue:
commit: 2fddf38
fix_rounds: 0
---
## Goal
A sixth tab, Practice, asks for the note of a dot marked `?`, with settings, score and streak. It leaves the content of the other tabs untouched. The other two quizzes follow in P5-07 and P5-08.

## Context
Brief: `wayfinder/tickets/039-practice-mode.md`.
- `src/lib/quiz.ts` (P5-05): questions from an injected `rng`, the answer check, score and streak, note labels.
- `src/App.svelte`: `Tab` is `Content['kind']`; `switchTab`, `openContent` and `loadView` park with `stash[tab] = content`. The page body tests `content.kind === 'progression'` first. The window's key handler calls `nudge()` for `←` and `→`; on Identify it already does nothing (P5-03). `snapshot()` feeds the session.
  Since P5-03 one setter changes the tuning and refits the Identify frets.
- `src/lib/Fretboard.svelte`: `onPickCell` (P5-03) turns off playing, centring, dragging and the drag hint. A dot's ARIA label is `name, role, string N fret F` (or `open string N`), and its text is `label`. The SVG, PNG and Print buttons are in this component.
- `src/lib/Progression.svelte` is the example of a tab with its own component, `<aside>`, `<section>` and scoped print rules.
- `src/lib/audio.svelte.ts`: `stopSequence()`.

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
- `Practice.svelte` holds the UI. Practice is not a `Content` kind: it is an extra tab id, holds its own session-only state, and offers no Favorites or share link. Do not store it as the session view.
- "Name the note": one dot, labelled `?`; the answer is one of 12 note buttons.
- Settings: fret range (0–4, 0–12, 0–24; default 0–12) and natural notes only. Score: correct / total and current streak, reset on a quiz or setting change, not persisted.
- The first answer counts. A wrong answer shows the right one on the neck, then "Next". A right one moves on after 700 ms.
- Do not leak the answer: the `?` dot's label says the string and fret but not the note. Results are announced through `role="status"`. Enter is the key for Next.
- Changing the tuning starts a new question. Leaving the tab stops sound and timers.

**Q07, the session while practising** (answered by the brief)
- The last view of a content tab stays the active `content` and is what the session holds; a refresh on Practice brings that view back. The tuning is shared by the whole app, so a change made on Practice is saved with it.
- Opening a link leaves Practice for the tab that owns the link's kind.
- `tab` and `content.kind` differ while Practice is open. Park by `content.kind`, not by `tab`, in `switchTab`, `openContent` and `loadView`. Returning to the tab whose content is still active must not reset it, and going to a different tab first must park it.

**Scope, local choices**
- Tab order: scale, chord, arpeggio, progression, identify, practice. Test for Practice before `content.kind` in the page body. `←` and `→` do nothing on Practice.
- The natural-notes switch shows only in this quiz. Settings and score live in the component, so leaving the tab resets them. A tuning change keeps the score. Show the quiz picker once there is a second quiz (P5-07).
- The new question for a new tuning is made in the same update as the tuning, as in P5-03: the old one may name a string that is gone, and `fretMidi` throws for it.
- The `?` dot: name and label `?`, and a role such as `note to name`. It makes no sound on a click, Enter or Space, because that would give the answer away: pass an `onPickCell` that does nothing.
- The exported title and file name name the quiz and the tuning, never the answer.
- `rng` is a prop with `Math.random` as its default, so that a server render can fix the question.

**Traps with keys and focus**
- A focused answer button turns Enter into a click. The same key press, also when held down, must not trigger Next as well.
- Do not disable the answer buttons after an answer: a disabled button loses the focus. Ignore the presses instead.
- After a wrong answer, focus Next. After Next, the focus returns to the answer button used last. Focus with `preventScroll`.
- Clear the 700 ms timer on a quiz, setting or tuning change and on leaving the tab.

## Acceptance criteria
- [x] AC1 (TICKET-039): Practice shows one `?` dot in range, 12 note buttons, the fret range (0–12 at first), the natural-notes switch, the score, the streak and the tuning picker. It shows no Favorites and no "Copy link".
- [x] AC2 (TICKET-039): the unanswered markup does not contain the note name in the dot or its label, and the label says the string and the fret. The exported title does not hold the answer. Pressing the dot plays nothing.
- [x] AC3 (TICKET-039): a wrong answer is announced through `role="status"` with the right note, shows it on the neck and offers Next. A right one is announced and moves on by itself after 700 ms, without Next.
- [x] AC4 (TICKET-039): the first answer decides the score; further presses do not change it.
- [x] AC5 (TICKET-039): a changed setting starts a new question and resets score and streak; a changed tuning starts a new question and keeps them, also when it has fewer strings.
- [x] AC6 (TICKET-039, in the browser): the quiz can be played from the keyboard alone. Enter on an answer button does not also trigger Next, and Enter then moves on.
- [x] AC7 (TICKET-039, in the browser): switching to Practice and back leaves the content of the other tabs untouched, also when another tab is opened first and after `←` and `→` on Practice.
- [x] AC8 (Q07): a refresh on Practice brings back the last content view, and the session never holds Practice. A share link opened on Practice shows its view in its own tab.
- [x] AC9: leaving the tab clears the timer: no question is made and no error is thrown afterwards.
- [x] AC10: `docs/USER_GUIDE.md` (now six tabs; what a refresh brings back; the keys), `README.md` and `CONTEXT.md` (Practice is a tab but not a `Content` kind; stash by kind; `Practice.svelte`) match.
- [x] AC11: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2: server render, `src/lib/Practice.test.ts` (new), with a seeded `rng`. Take the dot's group out of the markup and check it, since the neck also prints the names of the open strings. Check the title in the component's own code or as a pure function.
- AC4: covered in `src/lib/quiz.test.ts` (P5-05), and once in the browser test.
- AC3, AC4, AC5, AC6: one Playwright test in `e2e/practice.spec.ts` (new): the test works out the note from the string and fret in the dot's label, answers wrong and then right with the keyboard, and checks score, streak and focus. Then a tuning with fewer strings keeps the score, and another range resets it.
- AC7, AC8, AC9: one Playwright test in the same file: change the Scale tab, open Practice, press `→`, go to Chord and back to Scale; then refresh on Practice; then open a link on Practice. The fixture already fails on an uncaught error.
- Wait for the next question by its effect (the status or the dot changes), not by time.
- AC10: read the diff.

## Files likely touched
- `src/lib/Practice.svelte` (new), `src/lib/Practice.test.ts` (new), `src/App.svelte`, `e2e/practice.spec.ts` (new)
- `src/lib/Fretboard.svelte` only if the `?` label cannot be made from `name` and `role`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`

## Out of scope
- "Find the interval" (P5-07) and "Hear the interval" (P5-08).
- Coming back to Practice after a refresh; keeping score or settings; statistics, timed quizzes, microphone input (TICKET-039).
- Ticking task 5.4 in `docs/plan.md`; P5-08 does that.

## Notes
Known and accepted: in a question about an open string, the neck shows the string's name at its left end, as it always does.
Decided: the question and the result share one `role="status"` line, because the next question must be announced too when it comes by itself.
Decided: Enter is Next also when the focus is on no control (page body or the dot), because the brief names Enter as the key for Next.
Decided: a held Enter (key repeat) does nothing on the answer buttons and Next, because the focus moves between them.
Decided: an answered dot shows only the sharp name (`C♯`), because `C♯/D♭` is wider than a dot; its label and the status line give both.
Decided: pressing the range already chosen does nothing, because the setting did not change.

Test mapping (tester, round 1). U = `src/lib/Practice.test.ts`; B1, B2 = first and second test of `e2e/practice.spec.ts`.
- AC1: U "Practice shows one question, 12 answers, ..."; dot in range: U "the unanswered dot ..." (all 78 cells).
- AC2: U "the unanswered dot ..." (dot, label, status); B1 (exported title, pressing the dot plays nothing).
- AC3: B1 (status, right note on the neck, Next; right moves on without Next); B2 (not before 700 ms, then once; added by tester).
- AC4: B1 (second press after a wrong answer); B2 (second press after a right one; added); `src/lib/quiz.test.ts`.
- AC5: B1 (range and naturals reset; a tuning with fewer strings keeps the score); B2 (a setting change clears the pending timer; added).
- AC6: B1 (keyboard, held Enter, Enter as Next).
- AC7: B2 (arrows, another tab first).
- AC8: B2 (session, refresh, share link).
- AC9: B2 (leaving while a right answer waits).
- AC10: diff read. AC11: gate PASS (887 unit, 62 e2e); `practice.spec.ts` 20/20 with `--repeat-each=10`.
