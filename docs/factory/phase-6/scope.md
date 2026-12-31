# Phase 6 — Every player and instrument: scope

## Goal
Left-handed players, capo users and bassists get a correct neck, correct names and correct sound.

## In scope
- 6.1 Mirrored fretboard geometry (TICKET-040)
- 6.2 "Left-handed neck" setting, scroll to the nut, stepping in screen direction (TICKET-040)
- 6.3 `Tuning.capo`, `lastFret(tuning)` in every search and validation (TICKET-041)
- 6.4 "Capo" select, capo bar on the neck, shape names (TICKET-041)
- 6.5 Four bass presets, grouped picker, `instrumentFor` (TICKET-043)
- 6.6 Bass samples, loaded when a bass tuning is first used, or the documented fallback (TICKET-043)

## Out of scope
Partial capos and suggesting a capo position (TICKET-041). Choosing timbres by hand, slap or fretless sounds,
bass-specific voicing rules (TICKET-043). Offline use (Phase 7).

## Existing state
Nothing of the unit exists: no `capo`, `lefty`, `settings`, `instrumentFor` or bass preset in `src/`. Baseline: check clean,
890 unit and 65 browser tests pass (`.tmp/baseline.*.log`). To build on:
- `src/lib/theory.ts`: `Tuning`, `midiOf`, `fretMidi` (the one place a cell becomes a pitch), `LAST_FRET`, `PRESET_TUNINGS`,
  `TUNING_SPELLING` (private; `pitchFromMidi` spells with it).
- `src/lib/Fretboard.svelte`: `x()` already maps a fret to its x, but `cellAt()`, the open-string names, the strings'
  ends and several rects compute their own.
- `src/lib/TuningPicker.svelte` is rendered on all six tabs: in `App.svelte` twice (Identify; Scale, Chord and Arpeggio),
  in `Progression.svelte` and in `Practice.svelte`. A control placed in it reaches every tab.
- `<Fretboard>` has the same four call sites; each needs the `lefty` prop.
- `src/App.svelte` `setTuning()`: every tuning change of every tab goes through it.
- `src/lib/store.svelte.ts` `load()` returns stored data unchecked; `backupText` already leaves settings out.

### Tabs to cover
| Tab | Neck | What is special |
|---|---|---|
| Scale, Arpeggio | shared in `App.svelte` | window, octave roots, shape name |
| Chord | the same | voicings, barre, muted ×, shape name; an overlay uses the window |
| Progression | `Progression.svelte` | guide-tone lines, pins, own region, shape symbols in the rail |
| Identify | `App.svelte` | fret selects, `onPickCell`, stored frets |
| Practice | `Practice.svelte` | own setup with `lastFret`, range band, `onPickCell`, sound right after a tuning change |

## Checked by measuring (scripts not committed)
- Standard tuning with every string 2 semitones up: A major gives `3-2-0-0-0-3` first, so the capo criterion can be met.
- All 33 chord types on C, F♯ and A give at least one shape on each of the four bass presets, and the octave view finds
  roots for 1 to 3 octaves. No bass-specific rule is needed.
- Bass samples: see Q04 (size) and Q05 (licence). All 11 files from C♯1 to G3 sound the pitch in their name (within 0.1 semitone).

## Plan and briefs against the code
- **TICKET-043 cannot be met with the files as they are.** It asks for 5–6 notes in at most 1 MB; the smallest five that
  include a note at or below G1 take about 1.5 MB. See Q04.
- `docs/USER_GUIDE.md` says "all 24 frets", "0–24", "step with ← / →" and "basses … work the same way"; these change.
- `public/samples/guitar-acoustic/LICENSE.md` credits VCSL, but the source's `sample-source-info.txt` says "guitar ac - Iowa".
  This is older than the unit: do not change it here, but name it in `REPORT.md`, and do not copy that credit to the bass.

## Traps found in the code
Capo
- `chordVoicings` in `view.ts` searches a plain copy of the tuning, `{ strings }`, which would drop the capo. Its memo key
  holds only the open pitches, so standard with capo 2 and a tuning 2 semitones higher would share results although their
  last frets differ. Carry the capo into the copy, and `lastFret` into the key.
- `TuningPicker`: `set()` builds `{ name, strings }` and choosing a preset clones it; both lose the capo. `save()` assigns the
  named tuning back, which must keep the capo although the stored one has none.
- `parseTuning` also reads the custom tunings of a backup. `mergeBackup` must not add one with a capo to the picker.
- `setTuning` reacts only to the string count. A capo change must re-clamp `win` and reset `display.anchor` in the same
  update, also when made on Progression, Identify or Practice, or the session could hold a window that
  `parseSnapshot` refuses. `loadView` calls `setTuning` first and sets window and step after it, which is the right order.
- Practice: `nextRound(round, rng, tuning)` keeps the old `setup.lastFret`; with range 0–24 a capo would ask for frets that are gone.
- `parseFrets` serves pins and Identify. Pins stay form-checked against 24, Identify is checked against its tuning (Q07).
- Frets above `lastFret` in the parked Identify content (`stash.identify`) need the same care as in the active one (Q02).
- Note names on the neck come from the `Dot`s, but open-string names come from `pitch.note`: only these need the capo added.
Left-handed
- `x(f) + r` places the badges and `text-anchor="end"` the open-string names; `x - FRET_W / 2` is the left edge of a cell in both
  orientations, but a rect over several frets starts at the *highest* fret when mirrored.
- The thick nut line is the one between frets 0 and 1.
- With `lefty` off the markup must not change, so no new wrapper, class or attribute there.
- The hint texts and ← → act on the same `nudge()`; the direction flips only when it moves the window, not for lists.
Sound
- Practice plays "Hear the interval" in the same call that sets the tuning. An `$effect` that tells the audio module about the
  instrument would run too late, so do it inside `setTuning`, and once for the initial tuning.
- `preloadAudio` runs on every pointer and key press. It must load the current instrument only, and may not start audio
  without a user gesture (a link can bring a bass tuning without one).
- `Tone.loaded()` waits for every buffer; a second load must not make the first instrument unavailable.
- `loadAudio` in `e2e/fixtures.ts` waits for `D5.mp3` and "Loading guitar sounds…"; `e2e/playback.spec.ts:66` expects exactly 8 sample requests.
- Tone names sharps `C#1`; a `#` in a file name breaks its URL, and the source's names (`Cs1.mp3`) avoid that.

## Smallest options taken (local, cheap to change)
- Both new controls live in `TuningPicker`, under the tuning select. The capo select stores "None" as no field.
- The fret-to-x function and its inverse are pure and exported, so that Vitest can test them.
- With a capo the dots and frets keep their size and the neck is shorter; it is not stretched to the full width.
- Inlays that fall on or behind the capo (physical fret at or below the capo) are not drawn.
- A dragged region is cleared when the capo changes, on every tab; it may reach past the new last fret.
- `favoriteName` adds "capo 2" as a part of its own after the tuning: `A — Standard — capo 2 — frets 5–9`. The exported title has it too.
- `instrumentFor` ignores the capo (uses `midiOf`), so a capo never turns a bass into a guitar. "Highest" is by pitch, not by position.
- In the picker, "Yours" holds the custom tunings; it is absent while there are none. An unsaved tuning stays last.
- The loading line reads "Loading bass sounds…" for the bass. The guitar text stays.
- With a bass tuning only the bass samples load; the guitar's follow when a guitar tuning is chosen.
- In whole-neck mode, or with a dragged region, ← → still move the window as today, in screen direction.

## Constraints that apply
| Rule | Source |
|---|---|
| The briefs are settled and win over older specs | `.claude/factory.md` |
| Copy acceptance criteria into tickets; manual checks go to Notes and `REPORT.md` | `.claude/factory.md` |
| No new runtime dependency, no backend | `.claude/factory.md`, briefs |
| `Store.version` stays 1, new stored fields are optional, old data keeps loading | `.claude/factory.md`, briefs |
| Shapes are computed from intervals and tunings, never authored per tuning | `.claude/factory.md` |
| Every dot keeps a text and an ARIA label; nothing told by colour alone | `.claude/factory.md` |
| Mirror by geometry, never `scaleX(-1)`; with `lefty` off the markup is unchanged | TICKET-040 |
| Left-handedness is never in favorites, session or links | TICKET-040 |
| Frets are relative to the capo; `midiOf` stays capo-free; the picked root is the sounding one | TICKET-041 |
| Bass presets go at the end of `PRESET_TUNINGS`; indices of the others do not change | TICKET-043 |
| `playNote`, `strum` and `playSequence` keep their signatures | TICKET-043 |
| Never commit samples of unclear licence | TICKET-043 |
| A pin that does not fit is ignored, never deleted | TICKET-032 §5 |
| `parseSnapshot` returns `null` if any part is invalid, and never throws | TICKET-032 §3 |
| Notes asked for before the samples are ready are dropped, not queued | TICKET-028, TICKET-043 |
| Existing tests change only for deliberate behaviour, each one named | briefs |
| Pure logic in Vitest without a DOM; markup through `svelte/server`; browser behaviour in Playwright with `e2e/fixtures.ts`; wait on conditions, no retries, small suite | `.claude/factory.md` |
| Vocabulary of `CONTEXT.md`; UI, code and docs in English | `.claude/factory.md` |

Existing test that must change: `e2e/playback.spec.ts:110` presses "Next" in position mode, which becomes "higher frets".

## Definition of done
- All acceptance criteria of TICKET-040, TICKET-041 and TICKET-043 are met, and each brief is closed with a Resolution
- `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour (also `README.md` where it changes)
- Clicking and dragging hit the right cell in both orientations, and the setting survives a refresh
- The licence of the bass samples is confirmed at its source, or the documented fallback is in place (manual)
- No bass sample is requested while only guitar tunings are used
- All quality gates pass: `npm run check && npm test && npm run test:e2e`

## Scenarios and checks
None configured (`simulation` off, `quality_checks` empty). Needed in `e2e/`: click, centre and drag in both orientations; the setting
after a refresh and after loading a favorite; no bass request on guitar tunings, and one set of requests on the first bass tuning.
