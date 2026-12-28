---
id: TICKET-038
title: Connect chords and scales both ways
label: wayfinder:task
status: closed
assignee: null
blocked_by: [TICKET-037]
map: null
---

Answer two everyday questions: "which chords live in this scale?" and "what can I play over this
chord?". Blocked by TICKET-037 because harmonic and melodic minor need `mMaj7` and `maj7♯5`.

## What to build

**1. Diatonic sevenths.** On the Scale tab a *Triads / 7ths* switch above the degree chips. Generalise
`diatonicTriads()` into `diatonicChords(root, scale, size: 3 | 4)`; keep `diatonicTriads` as a thin
wrapper. Identify the quality by matching stacked intervals against `CHORDS`, not an if-chain.
Store the choice as `sevenths?: boolean` on the scale content. With 7ths on, a selected degree
highlights four notes, the 7th in its own role colour. Numerals: `Imaj7 ii7 iii7 IVmaj7 V7 vi7
viiø7`, that is, lower case already says minor, so `m` is dropped and `m7♭5` reads `ø7`.
This affects only these chips; the Progression tab's `numeralOf` is unchanged.

**2. From a scale degree to a chord.** With a degree selected, show two buttons: "Open in Chord tab"
(replaces its content with that chord) and "Add to overlay" (adds a slot to the Chord tab's parked
content, up to 3, and switches to it; disabled at 3, with a hint). Roots outside `ROOTS`, such as
E♯ or C♭, are replaced by the enharmonic root that is in `ROOTS`, or the root select would be blank.

**3. From a chord to scales.** On the Chord tab with one chord, and on the Arpeggio tab, a "Scales
that fit" list: pure `scalesFor(root, type)` in `theory.ts`, returning every `SCALES` key which,
from the chord's own root, contains all its tones, in `SCALES` order. A slash bass is ignored. Each
entry opens the Scale tab. If none fits, say so. Show the first 5 with "Show all".

## Out of scope

Scales from other roots, ranking by style, changes to the Progression tab's parent-scale logic.

## Acceptance criteria

- [x] C major sevenths: Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7♭5, with the numerals above
- [x] A harmonic minor sevenths: AmMaj7, Bm7♭5, Cmaj7♯5, Dm7, E7, Fmaj7, G♯°7
- [x] Every 7-note scale resolves every degree to a known chord for sizes 3 and 4
- [x] `scalesFor('C','dom7')` includes Mixolydian and excludes Major; `scalesFor('C','maj7')`
      includes Major and Lydian
- [x] A chord opened from F♯ major's 7th degree (E♯°) shows a valid root in the Chord tab
- [x] Old scale favorites load with triads

### Proven in the browser (`e2e/`)

- [x] "Add to overlay" keeps the chords already in the Chord tab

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

Chords and scales now lead to each other: a scale shows its triads or sevenths and sends one to the Chord tab,
and a chord lists the scales that fit it (factory run Phase 4, tickets P4-08 to P4-11).

**What changed**

- **Sevenths** `diatonicChords(root, scale, size)` in `theory.ts` finds each degree's type in `CHORDS`;
  `diatonicTriads` is a thin wrapper. The *Triads / 7ths* switch is stored as `sevenths` on the scale content.
- **Scale to chord** "Open in Chord tab" and "Add to overlay" appear with a degree selected. With three chords in
  the Chord tab, "Add to overlay" is off and a line below says why.
- **Chord to scales** `scalesFor(root, type)` in `theory.ts` and the new `ScalesThatFit.svelte`, on the Chord tab with
  one chord and on the Arpeggio tab. The first 5 show, with "Show all" if there are more; another chord closes it again.
  A scale opened from the list starts with triads and no degree selected.

**Decisions taken**

- D02 (`docs/factory/phase-4/decisions/D02-overlay-with-nothing-parked.md`): if the Chord tab has not been opened yet,
  "Add to overlay" starts the overlay with the new chord alone, without the default C major.
- Numerals outside C major follow the same rule: `iMaj7`, `IIImaj7♯5`, `vii°7`.
- Roots are mapped into `ROOTS` in both directions, by `menuRoot`: E♯° opens as F°, and the scales for C♭7 are on B.
  Where two roots fit, a flat name takes the flat one.
- "Off" is stored as an absent `sevenths`, so old favorites and backups still match.
- "All its tones" includes the optional ones; `optional` is about shapes only. So the altered scale is not listed for
  `7♯9` or `7♭9`, though players may expect it: it lacks the natural 5th those types hold. `maj7♯5` fits no scale.

**Existing tests changed:** in `src/lib/backup.test.ts`, "export then import into an empty store gives identical
favorites and tunings" and "importing the same file twice adds nothing the second time" count one more favorite,
because the sample store gained a scale with 7ths.

**Manual checks still open:** none; this brief lists none.
