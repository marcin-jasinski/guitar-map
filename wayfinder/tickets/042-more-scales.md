---
id: TICKET-042
title: More scales — blues, dominant and symmetric
label: wayfinder:task
status: closed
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

- [x] Spelling tests: C major blues = C D E♭ E G A; C whole tone = C D E F♯ G♯ B♭;
      C half–whole = C D♭ E♭ E F♯ G A B♭; C whole–half = C D E♭ F G♭ A♭ A B;
      E Phrygian dominant = E F G♯ A B C D
- [x] All existing inference tests pass unedited, and a test pins the list of nine
- [x] Phrygian dominant triads are major, major, dim, minor, dim, aug, minor
- [x] Position, octave and whole-neck views draw every new scale in every preset tuning, and
      playback gives exactly the drawn pitches
- [x] Every `SCALES` key appears in exactly one group of the select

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

- [x] Every acceptance criterion above is met and proven by a test or a command
- [x] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [x] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [x] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`

## Resolution

The Scale tab offers 18 scales under four headings, and in octave mode each of them runs through all the
octaves asked for, in every preset tuning (factory run Phase 4, tickets P4-06 and P4-07).

**What changed**

- **Data** `SCALES` has the six new scales after the existing ones. Each entry has a `group`, and no key was
  renamed.
- **Picker** The scale select has the four headings, derived from `SCALE_GROUPS`. `CHORD_GROUPS` uses the same helper.
- **Parent scale** `inferParent()` chooses from `PARENT_SCALES`, a fixed list of the nine scales it used before,
  in the same order, because the order breaks ties.
- **Octave paths** `octavePath()` used to stop early where the strings ran out: half–whole from F in standard
  tuning drew 9 of its 25 notes over three octaves. `usableAnchors()` and `octavePath()` now fall back to a
  *stretched* path.

**Decisions taken**

- D01 (`docs/factory/phase-4/decisions/D01-octave-path-that-stops-early.md`): if any root has a complete path
  within reach (at most three notes per string, 4 frets), exactly those roots and paths are offered, as before.
  Only if none has does a string keep the notes that no later string can play, with no cap. So a view that was
  complete keeps its roots, its path and any saved favorite.
- The fallback completes 48 cases of the new scales, counted over the preset tunings, roots and octaves. It also
  completes 58 cases of the old scales and 28 arpeggios (`sus4` 4; `7sus4`, `9sus4`, `11` and `m11` 6 each).
  All are at three octaves, and each offers a single root, so the root arrows have nowhere to go there.

**Known limit:** in a custom tuning whose strings are out of pitch order or far apart, a path may still stop
early. If no root has a complete path there, all roots are offered, as before.

**Existing tests changed:** none.

**Manual checks still open:** none; this brief lists none.
