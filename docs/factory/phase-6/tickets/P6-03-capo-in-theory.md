---
id: P6-03
title: Put the capo on the tuning and limit every search to the last fret
status: ready
plan_tasks: [6.3]
decisions: []
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit:
fix_rounds: 0
---
## Goal
A `Tuning` can carry a capo from 1 to 11. Pitches include it, frets count from it, and every shape, path, chain and pin stops at `lastFret(tuning)`. Without a capo every result is as before. Nothing in the app sets a capo yet.

## Context
Brief: `wayfinder/tickets/041-capo.md`.
- `src/lib/theory.ts`: `Tuning = { name?: string; strings: Pitch[] }`; `midiOf(pitch)`; `fretMidi(tuning, string, fret)`, the one place where a cell becomes a pitch; `LAST_FRET = 24`.
- `src/lib/view.ts` uses `LAST_FRET` in `rootAnchors`, `walk`, `board` (whole neck and window), `voicing` and `findVoicings`. `chordVoicings` remembers results in a memo.
- `src/lib/progression.ts` uses it in `pinFits` and `shiftPins`.
- Other uses belong to later tickets: `store.svelte.ts` (P6-04), `Fretboard.svelte` (P6-05), `quiz.ts` and the fret selects of `App.svelte` (P6-06), the window's `clamp` in `App.svelte` (P6-07).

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
- `Tuning.capo?: number` (1–11; absent means none). It belongs on the tuning because every pitch already flows through it, and favorites and the session embed it.
- Frets are **relative to the capo**, as in tabs: fret 0 is the capo. So `fretMidi = open string + capo + fret`, and the last usable fret is `24 - capo`. Add `lastFret(tuning)` and use it wherever `LAST_FRET` limits drawing, searching or validating.
- `midiOf` stays capo-free. Check every direct use of it on tuning strings.
- The picked root is always the sounding one.
- Pinned voicings that stop fitting are ignored by the existing rule (`pinFits` is false, the pin is kept). Add nothing for them.

**Direct uses of `midiOf` on tuning strings, checked**: `tuningWarnings` and "+ Add lower string" in `TuningPicker.svelte`. Both are about the open strings themselves, so both stay capo-free.

**Traps**
- `chordVoicings` searches a plain copy of the tuning, `{ strings }`, which would drop the capo. Carry the capo into the copy.
- Its memo key holds only the open pitches. Standard with capo 2 and a tuning 2 semitones higher have the same open pitches but another last fret, so they would share results. Put `lastFret` (or the capo) into the key.

## Acceptance criteria
- [ ] AC1 (TICKET-041): in standard tuning with capo 2 the open low E sounds F♯2 (MIDI 42), and the first shape of an A major chord is `3-2-0-0-0-3`.
- [ ] AC2 (TICKET-041): with capo 5 `lastFret` is 19 and nothing is searched above it: window, whole neck, octave paths, voicings, chain. Without a capo it is 24.
- [ ] AC3 (TICKET-041): octave roots and pin transposition use `lastFret(tuning)`: `rootAnchors`, `usableAnchors`, `pinFits` and `shiftPins` accept fret 19 and refuse 20 with capo 5. `shiftPins` drops or octave-shifts a pin that would pass 19.
- [ ] AC4 (TICKET-041): the pitches handed to playback (`cellMidis`, `chordVoicing`, `playedPitches`) include the capo.
- [ ] AC5: `chordVoicings` gives different, correct results for standard with capo 2 and for the tuning 2 semitones higher, in either order of asking.
- [ ] AC6 (TICKET-041): without a capo output is unchanged, and all existing tests pass unmodified.
- [ ] AC7: `CONTEXT.md` has the capo in its glossary (relative frets, `lastFret`, the sounding root, `midiOf` capo-free).
- [ ] AC8: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2: `src/lib/theory.test.ts` and `src/lib/view.test.ts`. A useful check: a tuning with capo `c` draws the same whole neck as the tuning `c` semitones higher, cut at `24 - c`.
- AC3: `view.test.ts` and `src/lib/progression.test.ts`. AC4, AC5: `view.test.ts`.
- With a high capo not every root has three full octaves on the neck; `usableAnchors` then offers incomplete paths, as it does today for narrow custom tunings. Do not demand completeness there.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/view.ts`, `src/lib/progression.ts`, with their tests; `CONTEXT.md`

## Out of scope
- Reading, saving and naming a capo (P6-04), drawing it (P6-05), the control (P6-07), shape names (P6-08).
- Partial capos and suggesting a capo position (TICKET-041).
- `docs/USER_GUIDE.md`: nothing is visible yet.

## Notes
