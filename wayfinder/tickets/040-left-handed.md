---
id: TICKET-040
title: Left-handed fretboard
label: wayfinder:task
status: closed
assignee: null
blocked_by: []
map: null
---

A switch that mirrors the neck: nut on the right, frets running left. String order top to bottom
does not change.

## What to build

- A "Left-handed neck" checkbox under the Tuning section, on every tab with a sidebar.
- It is a preference of the player, not of a view. Store it as `settings?: { lefty?: boolean }` in
  `Store`. Do not put it in favorites, the session snapshot or share links.
- `Fretboard.svelte` gets a `lefty` prop. Mirror by changing the geometry: one function maps a fret
  to its x, and `cellAt()` uses its inverse. **Do not** use a CSS or SVG `scaleX(-1)`; it would
  mirror the text.
- Check everything positioned by x: board, nut, frets, inlays, open-string names (now right of the
  nut), fret numbers, window band, barre, badges, muted `×`, ghosts, guide-tone lines, marquee.
- When the neck overflows (narrow screens), scroll it to the nut on first render and when the
  setting changes, so a left-handed player does not start at fret 24.
- In position mode ← → and ◄ ► follow the screen: → moves the window right, toward the nut. For
  lists (voicings, octave roots) → stays "next". `aria-label`s say "lower frets" / "higher frets"
  in position mode.
- Text readouts such as `x-3-2-0-1-0` stay low string to high.

## Acceptance criteria

- [x] With `lefty` off the rendered fretboard markup is the same as before
- [x] Render tests with `lefty`: fret 0 has the largest x, fret 24 the smallest, and no
      `scale(-1` appears
- [x] The fret-to-x mapping and its inverse round-trip for all 25 frets in both orientations

### Proven in the browser (`e2e/`)

- [x] Clicking a note plays it, clicking a fret centres it, and dragging selects the area under the
      pointer, in both orientations
- [x] The setting survives a refresh and loading a favorite does not change it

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

**What changed**

- **Geometry** `src/lib/neck.ts`: `fretX` maps a fret to its x and `fretAt` is the inverse, both mirrored for a
  left-handed neck. `Fretboard.svelte` has a `lefty` prop and places everything through them, so no text is mirrored.
- **Setting** "Left-handed neck" in `TuningPicker.svelte`, under the tuning select on all six tabs. It is stored as
  `settings.lefty` in `Store`, whose version stays 1.
- **Scrolling**: a neck wider than its column starts at its nut, when first drawn and when the setting changes.
- **Stepping**: in position mode ← → and ◄ ► move the window the way they point, and the buttons are labelled
  "lower frets" and "higher frets". Through voicings and octave roots they are still "Previous" and "Next".

**Decisions taken**

- The setting is absent from stored data until the checkbox is first used, and only `true` counts as left-handed.
- Favorites, the session, share links and the backup file do not hold it, and an import leaves it as it is.
- With the whole neck or a dragged region on show, ← → still move the hidden window, in screen direction.
- The arrow keys are ignored while the checkbox has the focus, as in every other input.
- The title of an exported image stays at its left margin.

**Manual checks still open:** none; this brief lists none.
