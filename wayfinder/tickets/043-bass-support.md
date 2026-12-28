---
id: TICKET-043
title: Proper bass support — tunings and low samples
label: wayfinder:task
status: open
assignee: null
blocked_by: []
map: null
---

The app accepts 4–8 strings, but has no bass preset, and the lowest guitar sample is D2, so a bass
E1 is that sample stretched down 10 semitones.

## What to build

**Tunings.** Append to `PRESET_TUNINGS`, at the end, because tests index into the list:

- `Bass — standard`: E1 A1 D2 G2
- `Bass — drop D`: D1 A1 D2 G2
- `Bass — 5-string`: B0 E1 A1 D2 G2
- `Bass — 6-string`: B0 E1 A1 D2 G2 C3

Group the picker with `<optgroup>`: Guitar, Bass, Yours.

**Sound.** Add a second `Tone.Sampler` with bass samples.

- Pure `instrumentFor(tuning)`: `'bass'` if the highest open string is below G3 (MIDI 55), else
  `'guitar'`. Choose by tuning, not by note, so a 7-string guitar never changes timbre mid-scale.
- `App.svelte` tells the audio module when the instrument changes. `playNote`, `strum` and
  `playSequence` keep their signatures.
- Load the bass samples only when a bass tuning is first used. Until they are ready notes are
  dropped, and the existing loading line shows, as with the guitar.
- Source: the `bass-electric` set of
  [nbrosowsky/tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), where the
  guitar samples came from. Take 5–6 notes covering about B0–G3, at most 1 MB in total, under
  `public/samples/bass-electric/`, with a `LICENSE.md` like the guitar's.
- **Verify the licence at the source first.** It must allow redistribution. If it does not, or the
  files cannot be downloaded, ship the tunings and `instrumentFor`, keep the guitar sampler for
  bass, and say so prominently in the Resolution. Never commit samples of unclear licence.

## Out of scope

Choosing timbres by hand, slap/fretless sounds, bass-specific voicing rules.

## Acceptance criteria

- [ ] `midiOf` tests: B0 = 23, E1 = 28
- [ ] `instrumentFor` returns bass for all four presets and guitar for every existing preset
- [ ] Scale, chord, arpeggio and progression views work on 4, 5 and 6 bass strings
- [ ] Preset indices of existing tunings are unchanged

### Proven in the browser (`e2e/`)

- [ ] No bass sample is requested while only guitar tunings are used

## Manual checks

- [ ] The licence was checked at the source and ships with the samples, or the fallback is documented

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
