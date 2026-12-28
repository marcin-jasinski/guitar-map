---
id: P4-08
title: Generalise diatonic triads to diatonicChords for sizes 3 and 4
status: done
plan_tasks: [4.5]
decisions: []
spec: []
worker: implementer
depends_on: [P4-03, P4-06]
size: S
issue:
commit: 3d65fb6
fix_rounds: 0
---
## Goal
A pure function gives the diatonic triads or sevenths of any 7-note scale, each matched to a type in `CHORDS`, with its numeral and symbol. Nothing visible changes yet; P4-09 uses it.

## Context
Brief: `wayfinder/tickets/038-chord-scale-links.md` (section 1).
- `src/lib/theory.ts`: `diatonicTriads(root, scale): Triad[]` returns `{ degree, numeral, symbol, notes }` per degree. It finds the quality with an if-chain. `notes` keep the scale's own spelling and labels; only
  `role` is re-keyed to the chord's root. It returns `[]` unless the scale has 7 notes. `noteMap()` in `src/lib/view.ts` and the chips in `src/App.svelte` use it.
- `CHORDS` has all the types needed since P4-03 (`mMaj7`, `maj7♯5`). `SCALES` has eleven 7-note scales since P4-06. In all of them every degree matches exactly one entry for sizes 3 and 4 (checked with a prototype).
- `numeralOf()` in `src/lib/progression.ts` is another function, for the Progression tab. It gives `iim7`.

**Rules that bind this ticket**
- The brief named above is the project owner's settled decision; it beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite the brief (`TICKET-0NN`) where the reason is there.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; keys of `SCALES` and `CHORDS` are never renamed.
- Shapes are computed from intervals and tunings, never authored per tuning.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser behaviour in Playwright under `e2e/`
  with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket names it, or deliberately changes the behaviour it pins; name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
No protocol decision; these come from the brief and an answered question.
- **Brief:** `diatonicChords(root, scale, size: 3 | 4)`; `diatonicTriads` stays as a thin wrapper. Identify the quality by matching the stacked intervals against `CHORDS`, not with an if-chain.
- **Brief and Q08, numerals:** the case comes from the 3rd. A lower-case numeral drops the leading minor `m` of the suffix, and `m7♭5` reads `ø7`. Every other suffix stays. The `m` of `maj7` on an
  upper-case numeral is not a minor sign and stays. Triad numerals do not change (`III+`, `vii°`). Symbols keep the full suffix: `AmMaj7`, `Bm7♭5`.
- Each result also holds the chord's own `root` (as spelled by the scale, such as `E♯`) and `type` (a `CHORDS` key): P4-10 opens the chord from them. Rename the type `Triad` to fit, for example `DiatonicChord`.
- Match the letter steps as well as the intervals (0 2 4 and 0 2 4 6), so that no shell or altered type can match by accident.

## Acceptance criteria
- [x] AC1 (TICKET-038): C major sevenths are Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7♭5, with the numerals `Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7`.
- [x] AC2 (TICKET-038): A harmonic minor sevenths are AmMaj7, Bm7♭5, Cmaj7♯5, Dm7, E7, Fmaj7, G♯°7, with the numerals `iMaj7 iiø7 IIImaj7♯5 iv7 V7 VImaj7 vii°7` (Q08).
- [x] AC3 (TICKET-038): every 7-note scale, on all 17 `ROOTS`, resolves every degree to a known chord for sizes 3 and 4: `type` is a `CHORDS` key, and the pitch classes of `notes` are those of `chordNotes(root, type)`.
- [x] AC4: with size 4, `notes` has four entries with the roles root, 3rd, 5th and 7th, in the scale's own spelling.
- [x] AC5: `diatonicTriads` gives the same degrees, numerals, symbols and notes as before. Scales without 7 notes give `[]` for both sizes.
- [x] AC6: `CONTEXT.md` names diatonic chords where it describes `theory.ts`.
- [x] AC7: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC5: `src/lib/theory.test.ts`. The existing "diatonic triads (§7)" tests stay unedited.
- AC6: read the diff.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/theory.test.ts`, `CONTEXT.md`

## Out of scope
- The Triads / 7ths switch, the stored choice and the highlight (P4-09).
- `numeralOf()`; ninths and larger stacks; chords of scales without 7 notes.
- Ticking task 4.5 in `docs/plan.md`: P4-09 does that.

## Notes
- Decided: `diatonicChords` has no fallback for an unmatched degree, because AC3's test proves every 7-note scale in `SCALES` matches; a new scale that does not would fail that test.
- One-off check for AC5 (not kept): `diatonicTriads` before and after gave equal degrees, numerals, symbols and notes for every scale on all 84 `SPELLED_ROOTS`. No existing test was changed.
- Test r1, AC1: `theory.test.ts` 'C major sevenths' (symbols and numerals).
- Test r1, AC2: 'A harmonic minor sevenths' (symbols and numerals).
- Test r1, AC3: 'every degree of every 7-note scale is a known chord, on every root' (extended: notes are the scale's own stacked in thirds, roles, `root`, `symbol`).
- Test r1, AC4: 'a seventh has four notes with their roles, spelled by the scale', and the extended AC3 loop for every chord.
- Test r1, AC5: 'diatonic triads (§7)' (unedited), added 'triad numerals do not change' (Altered), 'diatonicTriads is size 3; scales without 7 notes...'. One-off comparison with HEAD repeated: 1512 cases, 0 differ.
- Test r1, AC6: diff of `CONTEXT.md` (`theory.ts` row names diatonic chords).
- Test r1, AC7: gate passed (check, 582 unit, 52 e2e).
