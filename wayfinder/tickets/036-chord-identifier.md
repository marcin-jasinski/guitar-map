---
id: TICKET-036
title: "What chord is this?" — name a shape from its frets
label: wayfinder:task
status: open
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

- [ ] Tests, standard tuning, best match: `x-3-2-0-1-0` → C; `0-3-2-0-1-0` → C/E;
      `x-0-2-0-1-0` → Am7; `3-x-3-4-x-x` → G7 with the 5th omitted
- [ ] Notes C E G A with C lowest → C6 first, and Am7/C also listed
- [ ] Notes F below C E G → a C-over-F match is present
- [ ] C E G♯ and C°7 return their symmetrical names without duplicates
- [ ] The same shape in DADGAD is named by its sounding notes, not as in standard tuning
- [ ] Adding a new `CHORDS` entry needs no change in `identify.ts`
- [ ] A saved Identify favorite loads back into the Identify tab

### Proven in the browser (`e2e/`)

- [ ] The whole tab works from the keyboard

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
