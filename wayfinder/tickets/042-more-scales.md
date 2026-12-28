---
id: TICKET-042
title: More scales — blues, dominant and symmetric
label: wayfinder:task
status: open
assignee: null
blocked_by: []
map: null
---

## What to build

Append to `SCALES` in `theory.ts`, after the existing entries and in this order:

| Key | Intervals | Letter steps |
|---|---|---|
| `Major blues` | 0 2 3 4 7 9 | 0 1 2 2 4 5 |
| `Phrygian dominant` | 0 1 4 5 7 8 10 | 0 1 2 3 4 5 6 |
| `Altered (super Locrian)` | 0 1 3 4 6 8 10 | 0 1 2 3 4 5 6 |
| `Whole tone` | 0 2 4 6 8 10 | 0 1 2 3 4 6 |
| `Diminished (whole–half)` | 0 2 3 5 6 8 9 11 | 0 1 2 3 4 5 5 6 |
| `Diminished (half–whole)` | 0 1 3 4 6 7 9 10 | 0 1 2 2 3 4 5 6 |

- **Do not change parent-scale inference.** `inferParent()` loops over all 7-note scales, so two of
  these would silently join it. Restrict it to an explicit list of the nine scales it uses today.
- The altered scale keeps one letter per degree (C altered has F♭), like every 7-note scale here.
- Triad chips appear for the two 7-note additions through the existing "7 notes" rule; the others
  hide them.
- Group the scale select with `<optgroup>`: Major modes, Minor, Pentatonic and blues, Dominant and
  symmetric. Never rename existing keys, because favorites store them.

## Out of scope

Exotic scales, a user-defined scale editor, the remaining modes of harmonic and melodic minor.

## Acceptance criteria

- [ ] Spelling tests: C major blues = C D E♭ E G A; C whole tone = C D E F♯ G♯ B♭;
      C half–whole = C D♭ E♭ E F♯ G A B♭; C whole–half = C D E♭ F G♭ A♭ A B;
      E Phrygian dominant = E F G♯ A B C D
- [ ] All existing inference tests pass unedited, and a test pins the list of nine
- [ ] Phrygian dominant triads are major, major, dim, minor, dim, aug, minor
- [ ] Position, octave and whole-neck views draw every new scale in every preset tuning, and
      playback gives exactly the drawn pitches
- [ ] Every `SCALES` key appears in exactly one group of the select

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
