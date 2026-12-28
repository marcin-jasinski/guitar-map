---
id: TICKET-036
title: "What chord is this?" — name a shape from its frets
label: wayfinder:task
status: closed
assignee: null
blocked_by: [TICKET-032]
map: null
---

The reverse of the Chord tab: enter frets, get names. Most valuable in tunings with no chord books.

## What to build

A new tab, **Identify**, and a new content kind
`{ kind: 'identify'; frets: (number | null)[] }`, one entry per string, low to high.

**Input:**

- Click a position on the neck to set that string's fret; click it again to mute the string.
- The same through one select per string in the sidebar (`×`, `0`–`24`), labelled with guitarist
  string numbers. This is the keyboard and touch route.
- Give `Fretboard.svelte` an optional `onPickCell(string, fret)`. When set, a click anywhere on the
  neck reports the cell through the existing `cellAt()` geometry, and does not centre the window.
  Dragging a selection is off on this tab. Practice mode (TICKET-039) reuses this prop.
- "Clear" and "Play" (strum) buttons. Default frets are an open C, `x-3-2-0-1-0`, in tunings with
  6 strings, otherwise all muted. If the string count changes, reset to that default.

**Matching:** pure `identifyChord(midis: number[]): Match[]` in a new `src/lib/identify.ts`, with
`Match = { root; type; bass?: number; omits: string[] }`.

- Try all 12 roots, spelled `C C♯ D E♭ E F F♯ G A♭ A B♭ B`, against every `CHORDS` entry except the
  `shell` ones, which duplicate "7th chord without its 5th".
- A match is either exact, or lacks only a perfect 5th (`omits: ['5']`) in a chord of 4+ tones.
- The lowest sounding note, by pitch, is the bass; if it is not the root, set `bass` (semitones
  above the root).
- If the lowest note's pitch class sounds nowhere else, also try the remaining notes as a chord
  over that foreign bass. Exact matches only.
- Rank: exact with root in bass; exact inversion; no-5th with root in bass; no-5th inversion;
  foreign bass. Ties go by `CHORDS` order, then root order. Return at most 6, no duplicates.

**Output:** the best name large, the rest as "also". Each has "Open in Chord tab" via `openContent`.
Dots take the best match's names and role colours, or neutral ones without a match. With fewer than
3 different notes say "Add at least three different notes"; with no match, list the notes and
"No common chord name fits".

Update every place that switches on `Content['kind']`, including `describeContent`, `contentRoot`,
`snapshot`, `parseSnapshot` and the tab list. The view can be saved as a favorite.

## Acceptance criteria

- [x] Tests, standard tuning, best match: `x-3-2-0-1-0` → C; `0-3-2-0-1-0` → C/E;
      `x-0-2-0-1-0` → Am7; `3-x-3-4-x-x` → G7 with the 5th omitted
- [x] Notes C E G A with C lowest → C6 first, and Am7/C also listed
- [x] Notes F below C E G → a C-over-F match is present
- [x] C E G♯ and C°7 return their symmetrical names without duplicates
- [x] The same shape in DADGAD is named by its sounding notes, not as in standard tuning
- [x] Adding a new `CHORDS` entry needs no change in `identify.ts`
- [x] A saved Identify favorite loads back into the Identify tab

### Proven in the browser (`e2e/`)

- [x] The whole tab works from the keyboard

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

The new **Identify** tab names the chord of the frets set on it, in four commits (factory run Phase 5, tickets
P5-01 to P5-04).

**What changed**

- **Matching** `src/lib/identify.ts`: `identifyChord` as described above, and `identifyFrets`, which does the same
  for one fret per string in a tuning.
- **Links between tabs** Everything that opens content in another tab now starts at its first shape or root. This
  also changes the older links: "Open in Chord tab" and "Add to overlay" on the Scale tab, "Scales that fit", and
  those of the Progression tab. A plain tab switch keeps the step.
- **Tab and neck** The content kind `identify`, the string menus, Clear and Play, and `onPickCell` on
  `Fretboard.svelte`. The view can be saved, shared as a link and restored.
- **Names** `src/lib/ChordNames.svelte`, under the neck: the best name large, the others as "also", each with "Open in
  Chord tab", or one of the two messages. `identifyDots` in `view.ts` gives the dots the best match's names, role
  colours and bass badge, or neutral ones.

**Decisions taken**

- D01 (`docs/factory/phase-5/decisions/D01-name-of-identify-content.md`): the page heading is the frets alone,
  `x-3-2-0-1-0`. The exported title and the default favorite name put the best match in front:
  `C (x-3-2-0-1-0) — Standard`. Without a match they use the frets alone. "(no 5th)" shows only on the tab.
  Favorites already saved keep their names.
- D02 (`docs/factory/phase-5/decisions/D02-chords-order-for-ties.md`): "`CHORDS` order" in ties is the declared
  picker order, not the key order of the object, where JavaScript puts `6` and `13` first. So E G A C with E lowest
  is Am7/E before C6/E; you may have expected C6/E.
- The frets go back to the default when the string count changes, on whatever tab that happens. A saved view, link
  or backup entry whose list of frets has another length than the tuning is refused.
- A lowest note that sounds again on another string, at the same pitch or in any octave, is not tried as a foreign
  bass: F C E G gives C/F, F F C E G gives nothing. This follows "sounds nowhere else" above, and a test pins it.
- A match opens in the Chord tab at the chord's first shape, not at the shape that was identified.
- On paper the best name stays, since the printed heading holds only the frets; the other names do not print.

**Known limit:** a slash bass is spelled from the root by the rule of TICKET-030, so odd names such as E♭°7/D𝄫
can appear.

**Existing tests changed on purpose**

- `store.test.ts`: "an Identify view is named by its frets alone, never with a fret range", written earlier in this
  same work, expected `x-3-2-0-1-0 — Standard` as the favorite's name. By D01 it is now `C (x-3-2-0-1-0) — Standard`,
  and the test is part of "the name of an Identify view".
- `store.test.ts`: three loops over the content kinds also cover `identify`; no assertion changed.
- `Fretboard.test.ts`: the `draw` helper takes an optional `onPickCell`; no assertion changed.

**Manual checks still open:** none; this brief lists none.
