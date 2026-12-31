---
id: TICKET-041
title: Capo
label: wayfinder:task
status: closed
assignee: null
blocked_by: [TICKET-032]
map: null
---

A capo from fret 1 to 11, on every tab.

## What to build

- `Tuning.capo?: number` (1–11; absent means none). It belongs on the tuning because every pitch
  already flows through it, and favorites and the session embed it.
- Frets are **relative to the capo**, as in tabs: fret 0 is the capo. So
  `fretMidi = open string + capo + fret`, and the last usable fret is `24 - capo`. Add
  `lastFret(tuning)` and use it wherever `LAST_FRET` limits drawing, searching or validating.
- `midiOf` stays capo-free. Check every direct use of it on tuning strings.
- The picked root is always the **sounding** one. When a capo is on, also show the shape name:
  heading "A · G shape, capo 2". The shape root is the sounding root minus the capo, spelled as in
  `TUNING_SPELLING`. Show it for chords, arpeggios and scales; in the progression rail show the
  shape symbol beside the sounding one.
- Control: a "Capo" select under Tuning (None, 1–11). Changing it re-clamps the window and resets
  the voicing/octave step. Choosing another tuning keeps the capo.
- Neck: draw a capo bar at fret 0, label it "Capo 2", and show the sounding note of each open
  string. The neck gets shorter: frets above `lastFret` are not drawn. Inlays stay at their
  physical frets, i.e. shifted down by the capo.
- `collectTuning` saves tunings **without** the capo, and comparing with presets ignores it.
  `favoriteName` adds "capo 2".
- Pinned voicings that stop fitting are ignored by the TICKET-032 rule. Add nothing here.
- `parseSnapshot` accepts a capo of 1–11 and rejects anything else.

## Out of scope

Partial capos, suggesting the best capo position.

## Acceptance criteria

- [x] Standard tuning, capo 2: open low E sounds F♯2, and an A major chord offers `3-2-0-0-0-3`,
      labelled "G shape"
- [x] With capo 5 nothing is drawn, searched or played above fret 19
- [x] Without a capo, output and all existing tests are unchanged
- [x] Saving a favorite with a capo restores it, and adds no duplicate tuning to the picker
- [x] Playback pitches include the capo
- [x] Window clamping, octave roots and pin transposition use `lastFret(tuning)`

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

A capo on fret 1 to 11 works on every tab, in six commits (factory run Phase 6, tickets P6-03 to P6-08).

**What changed**

- **Model** `src/lib/theory.ts`: `Tuning.capo`, `fretMidi` with the capo in it, `lastFret(tuning)` and `withCapo`. Every
  search, window, path, pin and drawing stops at `lastFret(tuning)`.
- **Stored views**: `parseSnapshot` accepts a capo of 1–11 only. Favorites, links and the session keep it, custom
  tunings are saved without it, and favorite names and exported titles add "capo 2".
- **Neck** `Fretboard.svelte`: a bar labelled "Capo 2" at fret 0, the sounding open strings, inlays at their physical
  frets, and a neck that ends at `lastFret(tuning)`.
- **Control**: a "Capo" select in `TuningPicker.svelte`, on all six tabs. A change fits the window, resets the voicing
  or octave step and clears a dragged region; another tuning keeps the capo.
- **Shape names**: `shapeRoot` and `describeShape` word the heading, and the progression rail shows the shape symbol.

**Decisions taken**

- D01 (`docs/factory/phase-6/decisions/`): the heading names the full chord symbol for chords and arpeggios, slash
  bass included, and the root alone for scales. An overlay reads `A + E · G + D shapes, capo 2`.
- D02 (same place): a new tuning or capo mutes only the Identify strings set above the new last fret, also while
  another tab is open. Removing the capo does not bring them back.
- Identify and Practice show no shape name; favorite names and exported titles hold none either.
- Remembered voicings are kept apart by the last fret as well as the open pitches. `findVoicings` and `board` trust the
  capo's range, because `parseSnapshot` has checked it.
- `tuningTitle` words a tuning with its capo, so that the tuning list can still match by the name alone. A custom tuning
  in a backup with an invalid capo is skipped and counted as unreadable.
- A fret stays as wide with a capo, so the drawing gets narrower and stays at the left of its column, also when
  left-handed. A neck wider than its column scrolls back to the nut when its length changes.
- The Practice ranges come from `fretRanges(tuning)`, so the longest is the whole shortened neck.
- Clearing a dragged region covers the Progression tab's own one too.

**Known limits**

- An overlay draws notes and not fingerings, so "shapes" is meant loosely there.

**Manual checks still open:** none; this brief lists none.

**Changed later (2026-12-31, by the project owner)**

- Frets are shown with their numbers on the guitar, not counted from the capo, which confused players: the neck with
  capo 2 starts at 2, and the A major shape reads `5-4-2-2-2-5`. Only the display changed (`fretNumber`); code and stored
  views still count from the capo.
- Another capo leaves the position window on the same frets of the guitar.
