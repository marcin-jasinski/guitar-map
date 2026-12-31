---
id: P6-09
title: Add bass tunings, a grouped picker and instrumentFor
status: done
plan_tasks: [6.5]
decisions: []
spec: []
worker: implementer
depends_on: [P6-07]
size: S
issue:
commit: 52695ac
fix_rounds: 0
---
## Goal
The tuning picker offers four bass tunings, grouped as Guitar, Bass and Yours, and every view works on them. A pure `instrumentFor(tuning)` says whether a tuning is a bass or a guitar; P6-11 uses it for the sound.

## Context
Brief: `wayfinder/tickets/043-bass-support.md`.
- `src/lib/theory.ts`: `PRESET_TUNINGS` (8 guitar tunings, built with `pitches('E2 A2 …')`), `midiOf`, `Tuning` with an optional `capo` (P6-03).
- `src/lib/TuningPicker.svelte`: one flat list, `[...PRESET_TUNINGS, ...store.customTunings]`, plus an "(unsaved)" option at the end when the current tuning is not in it. Entries are found by their name.
- Tests and code index into `PRESET_TUNINGS`.

**Rules that bind this ticket**
- The brief is the project owner's settled decision and beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite the brief (`TICKET-0NN`) where the reason is there.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; keys of `SCALES` and `CHORDS` are never renamed.
- Shapes are computed from intervals and tunings, never authored per tuning.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser behaviour in Playwright under `e2e/`
  with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket names it; name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. If Chromium is missing: `npx playwright install chromium`.
- Line numbers below are from before the phase and may have shifted.

## Decisions to apply
**Brief**
- Append to `PRESET_TUNINGS`, at the end: `Bass — standard` (E1 A1 D2 G2), `Bass — drop D` (D1 A1 D2 G2), `Bass — 5-string` (B0 E1 A1 D2 G2), `Bass — 6-string` (B0 E1 A1 D2 G2 C3).
- Group the picker with `<optgroup>`: Guitar, Bass, Yours.
- Pure `instrumentFor(tuning)`: `'bass'` if the highest open string is below G3 (MIDI 55), else `'guitar'`. By tuning, not by note.

**Scope, local choices**
- `instrumentFor` goes in `theory.ts` with `type Instrument = 'guitar' | 'bass'`. It uses `midiOf` and so ignores the capo: a capo never turns a bass into a guitar. "Highest" is by pitch, not by position, because a custom tuning may be out of order.
- Presets go into their group by `instrumentFor`. "Yours" holds the custom tunings and is absent while there are none. The unsaved tuning stays last, outside the groups.
- No bass-specific voicing rule.

**Measured while writing this ticket, with the four presets added to the present code**
25 existing cases in `src/lib/view.test.ts` fail, from three test definitions that loop over all of `PRESET_TUNINGS`. They pin what is true of the guitar presets only, not a defect:
- "%s is complete from every root offered, in every preset tuning" and "the %s arpeggio runs through three octaves in every preset tuning": a neck with 4 or 5 bass strings spans less than four octaves, so some roots have no full three octaves: on `Bass — standard` all but E, F, F♯/G♭ and G; on `Bass — drop D` the same and D, D♯/E♭; on `Bass — 5-string` only G♯/A♭, A and A♯/B♭ are missing. There `usableAnchors` offers incomplete paths, as it does today for custom tunings. One and two octaves are complete from every root on all four, three also on `Bass — 6-string`. Wherever some offered root has room for the octaves asked, every path was complete.
- "every extended or altered type has a shape in %s, and none omits a required tone": `6/9` has five required tones and four strings cannot sound them, so the shapes are found by the fallback and `omits` names the rest. All other types are complete, and every type has a shape on every root, on all four.

## Acceptance criteria
- [x] AC1 (TICKET-043): `midiOf` tests: B0 = 23, E1 = 28.
- [x] AC2 (TICKET-043): `instrumentFor` returns bass for all four presets, with any capo, and guitar for every existing preset. A highest string of F♯3 gives bass and G3 guitar.
- [x] AC3 (TICKET-043): scale, chord, arpeggio and progression views work on 4, 5 and 6 bass strings: position, octave and whole-neck views draw notes of the content only; every chord type has a shape on every root; `solveChain` gives one fret per string for each chord.
- [x] AC4 (TICKET-043): the indices of the existing presets are unchanged.
- [x] AC5 (TICKET-043): the picker shows the groups as described, the current tuning is selected, and an unsaved one stays last.
- [x] AC6 (brief, "Done when"): `docs/USER_GUIDE.md` (Tuning), `CONTEXT.md` and `README.md` match, and task 6.5 is ticked in `docs/plan.md`. They do not yet promise a bass sound.
- [x] AC7: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2, AC4: `src/lib/theory.test.ts`. AC5: server render, `src/lib/TuningPicker.test.ts`.
- AC3: `src/lib/view.test.ts` and `src/lib/progression.test.ts`. Keep the run time modest: a few roots and types per tuning are enough. Include that `omits` is not empty for `6/9` on four strings, and that a path is complete wherever the neck has room.
- Existing tests to change: only the three definitions above, by limiting their loops to the guitar presets (`instrumentFor(t) === 'guitar'`) and saying so in their names. What they demand of the guitar presets stays the same. Name them in Notes.
- No browser test: P6-11 chooses a bass tuning in the browser.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/TuningPicker.svelte`, `src/lib/theory.test.ts`, `src/lib/TuningPicker.test.ts`, `src/lib/view.test.ts`, `src/lib/progression.test.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 6.5)

## Out of scope
- The bass samples (P6-10) and the sampler (P6-11). Until then a bass tuning plays through the guitar samples.
- Changing `usableAnchors`, the voicing search or `defaultFrets` for the bass. The Identify tab starts as TICKET-036 says: an open C shape on 6 strings, all muted on 4 and 5.

## Notes

- Existing tests changed, all in `src/lib/view.test.ts`, by limiting their loops to the guitar presets and saying so in the names, because they pin what only a guitar neck has room for: "%s is complete from every root offered, in every preset guitar tuning", "the %s arpeggio runs through three octaves in every preset guitar tuning", "every extended or altered type has a shape in the guitar tuning %s, and none omits a required tone". `TuningPicker.test.ts` also resets `store.customTunings` in its `afterEach`; no expectation changed.
- Decided: the user guide says that three octaves may stop early on 4 and 5 bass strings and that `6/9` is incomplete on four, because the player sees both.
- Decided: the guitar and bass presets are filtered with `instrumentFor` in the picker, and an empty group is left out by one rule for all three.
- AC → test mapping (tester, round 1):
  - AC1: `theory.test.ts`, the `midiOf` test (B0 = 23, E1 = 28).
  - AC2: `theory.test.ts` "bass tunings (TICKET-043)": every preset with capo 0–11; F♯3/G3 boundary, highest by pitch.
  - AC3: `view.test.ts` per bass preset (position/octave/whole notes, complete octave paths, every chord type on every root); `progression.test.ts` "the chain gives one fret per string"; `ProgressionTab.test.ts` "the neck of the tab draws the notes of the progression" (added).
  - AC4: `theory.test.ts` "the bass presets come after the guitar ones, whose indices stay".
  - AC5: `TuningPicker.test.ts` "the tuning list (TICKET-043)".
  - AC6: by reading the diff of `USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md`; no bass sound is promised.
  - AC7: gate run `.tmp/P6-09.r1`: check ok, 1147 unit and 73 browser tests pass.
