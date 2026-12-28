---
id: TICKET-039
title: Practice mode — fretboard and ear quizzes
label: wayfinder:task
status: open
assignee: null
blocked_by: [TICKET-036]
map: null
---

A **Practice** tab with three short quizzes in the current tuning. Blocked by TICKET-036, which adds
`onPickCell` to the fretboard.

## What to build

`Practice.svelte` for the UI and `src/lib/quiz.ts` for pure logic taking an injected
`rng: () => number`. Practice is **not** a `Content` kind: it is an extra tab id, holds its own
session-only state, and offers no Favorites or share link. Do not store it as the session view.

| Quiz | Question | Answer |
|---|---|---|
| **Name the note** | One dot, labelled `?` | 12 note buttons |
| **Find the interval** | A root is shown; "Find the ♭3" | Click any correct cell in range |
| **Hear the interval** | Root then second note are played, nothing is drawn | 12 interval buttons |

Rules:

- Settings: fret range (0–4, 0–12, 0–24; default 0–12), and natural notes only (quiz 1).
- Intervals are ♭2 to the octave: `♭2 2 ♭3 3 4 ♭5 5 ♭6 6 ♭7 7 8`. In quiz 3 the second note is always
  higher, and it can be replayed any number of times.
- Note buttons read `C`, `C♯/D♭` and so on; compare pitch classes, never names.
- Quiz 2 accepts any octave of the target. The generator guarantees at least one correct cell in
  range.
- No question repeats immediately. The first answer counts. A wrong answer shows the right one on
  the neck, then "Next". A right one moves on after 700 ms.
- Score: correct / total and current streak, reset on quiz or setting change. Not persisted.
- **Do not leak the answer:** the `?` dot's `aria-label` says the string and fret but not the note.
- Results are announced through `role="status"`. Keys: Enter for Next, `R` to replay.
- In quiz 2, keyboard users answer with string and fret selects and a "Check" button.
- Changing the tuning starts a new question. Leaving the tab stops sound and timers.

## Out of scope

Microphone input, spaced repetition, long-term statistics, chord-quality or timed quizzes.

## Acceptance criteria

- [ ] With a seeded rng, 500 questions of each kind are in range, answerable and never repeat
      back to back, in standard, DADGAD, 4-string and 8-string tunings
- [ ] Natural-notes-only never asks for an accidental
- [ ] A test proves the unanswered markup of quiz 1 does not contain the note name in the dot or
      its label
- [ ] The first answer decides the score; further clicks do not change it

### Proven in the browser (`e2e/`)

- [ ] All three quizzes can be completed from the keyboard
- [ ] Switching to Practice and back leaves the other tabs' content untouched

## Working rules (unattended run)

- The decisions above are settled by the project owner: treat them as already answered, do not
  reopen them. A local choice the ticket leaves open: take the smallest option and note it. A
  load-bearing one: use the factory's decision protocol, not a guess.
- Stay inside this ticket's scope. No new runtime dependency, no backend, UI copy in English.
- Old data must keep loading: `Store.version` stays `1`, new stored fields are optional.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and
  name each one in the notes; an unexplained test change counts as weakening.
- Put logic in pure functions with Vitest tests beside the module (`src/lib/*.test.ts`);
  components' markup through `svelte/server` `render`. What needs a real browser gets a Playwright
  test under `e2e/`, using `e2e/fixtures.ts`.
- "Manual checks", where present, are for a human. Implement the behaviour, but do not tick them and
  do not fail or park the work because they have no automated test.

## Done when

- [ ] Every acceptance criterion above is met and proven by a test or a command
- [ ] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [ ] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [ ] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`
