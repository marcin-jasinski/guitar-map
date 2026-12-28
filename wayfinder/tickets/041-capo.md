---
id: TICKET-041
title: Capo
label: wayfinder:task
status: open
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

- [ ] Standard tuning, capo 2: open low E sounds F♯2, and an A major chord offers `3-2-0-0-0-3`,
      labelled "G shape"
- [ ] With capo 5 nothing is drawn, searched or played above fret 19
- [ ] Without a capo, output and all existing tests are unchanged
- [ ] Saving a favorite with a capo restores it, and adds no duplicate tuning to the picker
- [ ] Playback pitches include the capo
- [ ] Window clamping, octave roots and pin transposition use `lastFret(tuning)`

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
