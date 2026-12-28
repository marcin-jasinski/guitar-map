---
id: P5-08
title: Add the "Hear the interval" quiz, and close TICKET-039
status: ready
plan_tasks: [5.4]
decisions: []
spec: []
worker: implementer
depends_on: [P5-05, P5-06, P5-07]
size: M
issue:
commit:
fix_rounds: 0
---
## Goal
A third quiz plays a root and then a higher note, with nothing drawn, and asks for the interval. It can be replayed any number of times. As the last ticket of the brief, this one also closes TICKET-039.

## Context
Brief: `wayfinder/tickets/039-practice-mode.md`.
- `src/lib/quiz.ts` (P5-05): questions for this quiz (two cells in range, the second 1 to 12 semitones higher), the check and 12 interval labels.
- `src/lib/Practice.svelte` (P5-06, P5-07): quiz picker, settings, score, status line, Next, timer and focus rules.
- `src/lib/audio.svelte.ts`: `playSequence(lap, loop)`, where `lap()` returns `{ midis, gap, closes }` with `gap` in seconds, plays through an output that `stopSequence()` cuts; a new run replaces the old one. `playNote` rings on and cannot be taken back. Notes asked for before the samples have loaded are dropped.
- `src/App.svelte` loads the samples on the first click or key press and shows "Loading guitar sounds…" meanwhile.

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
- Root then second note are played, nothing is drawn; the answer is one of 12 interval buttons, `♭2` to `8`. The second note is always higher. It can be replayed any number of times. Key `R` replays.
- The first answer counts. A wrong answer shows the right one on the neck, then "Next" (Enter); a right one moves on after 700 ms. Leaving the tab stops sound and timers.

**Q08, the sound** (answered by decision D01 of phase 3: Stop cuts what playback started, and notes the player clicks ring on)
- Use `playSequence` with a lap of the two notes and no loop, and `stopSequence` to silence it. Do not use `playNote` with a timer: a note already started would ring on after leaving. The audio module needs no change.
- A new run replaces the old one, so Replay and the next question never overlap the last.

**Scope, local choices**
- A new question plays by itself, also after Next, after a right answer and after a setting or tuning change. If the samples are not loaded yet, the notes are dropped, as everywhere in the app, and Replay plays them.
- `R` works in this quiz only, in either case. Ignore it in inputs and selects, and with Ctrl, Cmd or Alt, because Ctrl+R reloads the page.
- The natural-notes switch and the string and fret selects are hidden. No range band: nothing is drawn before the answer.
- After a wrong answer the neck shows both notes, and the status names the interval. After Next, the focus returns to the answer button used last.
- Changing the quiz stops the sound.

## Acceptance criteria
- [ ] AC1 (TICKET-039): the quiz plays two notes, the second higher, and draws no dot until it is answered. No text, label or title gives the notes away.
- [ ] AC2 (TICKET-039): a "Replay" button and `R` play the two notes again, any number of times, before and after the answer. `R` is ignored in a select or input and with Ctrl or Cmd.
- [ ] AC3 (TICKET-039): there are 12 interval buttons, `♭2` to `8`. A wrong answer names the right interval through `role="status"`, shows both notes on the neck and offers Next; a right one moves on after 700 ms.
- [ ] AC4 (TICKET-039): leaving the tab or changing the quiz stops the sound and the timer.
- [ ] AC5 (TICKET-039, in the browser): this quiz can be completed from the keyboard, and with P5-06 and P5-07 so can all three.
- [ ] AC6: `docs/USER_GUIDE.md` describes the quiz and the `R` key, under Practice and under "Keyboard". `CONTEXT.md` and `README.md` match.
- [ ] AC7 (brief, "Done when"): every criterion of TICKET-039 is met. `wayfinder/tickets/039-practice-mode.md` has its proven boxes ticked, ends with `## Resolution` (what changed, decisions taken, manual checks still open: none) and has `status: closed`. Task 5.4 is ticked in `docs/plan.md`.
- [ ] AC8 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1 (no dot, no leak), AC3 (buttons): server render, `src/lib/Practice.test.ts`.
- AC2–AC5: one Playwright test in `e2e/practice.spec.ts`, with `loadAudio` and `played()` from the fixtures: choosing the quiz starts two samples, `R` two more, and `R` in the range select none. Answer from the keyboard, go on with Enter, then leave the tab right after a replay and see that no further sample starts and `level()` falls to silence.
  To make the answers known, replace `Math.random` in the page with a fixed value before opening the quiz.
- AC6, AC7: read the diff.

## Files likely touched
- `src/lib/Practice.svelte`, `src/lib/Practice.test.ts`, `e2e/practice.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 5.4), `wayfinder/tickets/039-practice-mode.md`

## Out of scope
- Falling or simultaneous intervals, a volume or tempo control, any change in `audio.svelte.ts`.
- Playing dropped notes once the samples have loaded.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those. Other briefs.

## Notes
For the Resolution, check against the code and the Notes of P5-05 to P5-07, and include:
- D03: the shown root is never an answer, and picking it is ignored with a message. D04: clicks beyond the range are ignored, and the range is marked with the window band.
- Practice is a tab id and not a `Content` kind; content is parked under its own kind; a refresh brings back the last content view.
- A tuning change keeps the score; settings and score are lost on leaving the tab.
- The brief has `map: null`, so no map needs a pointer; its front matter is the tracker entry.
- Manual checks: the brief lists none.
