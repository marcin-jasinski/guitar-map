---
id: TICKET-043
title: Proper bass support — tunings and low samples
label: wayfinder:task
status: closed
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

- [x] `midiOf` tests: B0 = 23, E1 = 28
- [x] `instrumentFor` returns bass for all four presets and guitar for every existing preset
- [x] Scale, chord, arpeggio and progression views work on 4, 5 and 6 bass strings
- [x] Preset indices of existing tunings are unchanged

### Proven in the browser (`e2e/`)

- [x] No bass sample is requested while only guitar tunings are used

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

- [x] Every acceptance criterion above is met and proven by a test or a command
- [x] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [x] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [x] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`

## Resolution

Basses have their own tunings and their own recorded sound. The licence allowed the samples, so the fallback was not
needed. Three commits (factory run Phase 6, tickets P6-09 to P6-11).

**What changed**

- **Tunings** `src/lib/theory.ts`: the four bass presets at the end of `PRESET_TUNINGS`, and `instrumentFor(tuning)`.
  `TuningPicker.svelte` groups the list as Guitar, Bass and Yours.
- **Samples** `public/samples/bass-electric/`: C♯1, G1, C♯2, G2, C♯3 and G3 with `LICENSE.md`, 967,071 bytes in all.
- **Sound** `src/lib/audio.svelte.ts`: one sample set per instrument, each loaded once, when a tuning of that instrument
  is first used and after the first gesture. `setInstrument`, called by `App.svelte` with every tuning, chooses it.
  `playNote`, `strum` and `playSequence` keep their signatures. The loading line names the instrument.

**Decisions taken**

- D03 (`docs/factory/phase-6/decisions/`): a run goes on when the instrument changes. The lap under way ends on the old
  one and the next lap takes the new one, silent until its samples are ready. Clicks and the highlight go on meanwhile.
- D04 (same place): the samples are shortened copies of the source's MP3s, faded at the end and not encoded again. G3 is
  longer, because it serves every higher note.
- With a bass tuning only the bass samples load; the guitar's follow when a guitar tuning is chosen.
- A capo does not change the instrument.

**Known limits**

- If an instrument's samples fail to load, it stays silent until the page is refreshed. The other instrument still plays.
- On a custom bass with a string above C3 the highest notes stop before 4 s, silently.
- On 4 or 5 bass strings three octaves do not fit above every root, and four strings cannot sound all of a 6/9 chord.

**Manual checks still open**

- The licence was checked at the source and ships with the samples (the evidence is in the notes of P6-10); a human
  confirms it.
- Listen to one note from each bass file, and to a slow 4 s chord high on the top strings of the 6-string bass. Nobody
  has listened to them yet.
