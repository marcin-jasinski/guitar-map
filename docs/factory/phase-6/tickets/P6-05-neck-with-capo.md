---
id: P6-05
title: Draw the neck with a capo
status: done
plan_tasks: [6.4]
decisions: []
spec: []
worker: implementer
depends_on: [P6-01, P6-03]
size: M
issue:
commit: ba81077
fix_rounds: 0
---
## Goal
With a capo on the tuning, the neck shows a labelled capo bar at fret 0, the sounding names of the open strings and the inlays at their physical frets, and it ends at the last usable fret. This works in both orientations. Without a capo nothing changes.

## Context
Brief: `wayfinder/tickets/041-capo.md`.
- Since P6-03 `Tuning` has `capo?: number` (1–11), `fretMidi` includes it, and `lastFret(tuning)` is `24 - capo`.
- Since P6-01 `src/lib/neck.ts` maps a fret to its x and back for a given last fret and `lefty`.
- `src/lib/Fretboard.svelte` still draws 24 frets: `LAST_FRET` is in the width, the wood, the fret lines, the strings, the click zones, the dots and `cellAt()`. `INLAYS` and `DOUBLE_INLAYS` are physical frets. Open-string names are `pitch.note`.
- The SVG is `width: 100%; min-width: 1040px`, and the print rule sets `min-width: 0`. So a shorter `viewBox` alone would be stretched, and every dot with it.
- `src/lib/export.ts` takes the size of an image from the `viewBox`.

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
- Draw a capo bar at fret 0, label it "Capo 2", and show the sounding note of each open string.
- The neck gets shorter: frets above `lastFret` are not drawn. Inlays stay at their physical frets, i.e. shifted down by the capo.

**Scope, local choices**
- The dots and frets keep their size and the neck is shorter; it is not stretched to the full width. Scale both the width and the minimum width by the drawn width over the full one, for example with a CSS variable that is set only with a capo. An inline `min-width` would beat the print rule.
- Inlays that fall on or behind the capo (physical fret at or below the capo) are not drawn.
- The bar lies behind the dots of fret 0, so that open notes stay readable. The label is SVG text above it, so that an exported image has it too.
- Fret numbers stay relative: 0 at the capo.

**Traps**
- Note names on the neck come from the dots, but the open-string names come from `pitch.note`: only these need the capo added. Spell them with `pitchFromMidi`. Without a capo keep `pitch.note`, or D♭ would turn into C♯.
- Without a capo the markup must not change: no new wrapper, class or attribute.

## Acceptance criteria
- [x] AC1 (TICKET-041): with capo 5 nothing is drawn above fret 19: 20 fret numbers (0–19), no dot, line or click zone beyond, and a pointer at the far end gives fret 19.
- [x] AC2 (TICKET-041): with capo 2 the neck shows a bar at fret 0 labelled "Capo 2", and the open strings of standard tuning read F♯ B E A C♯ F♯ from the lowest.
- [x] AC3 (TICKET-041): with capo 2 the first inlays are at relative frets 1, 3, 5 and 7 and the double one at 10; with capo 5 none is drawn for frets 3 and 5.
- [x] AC4: with a capo one fret is as wide on the screen as without one, also on a narrow screen that scrolls, and the neck still fits a printed page.
- [x] AC5: AC1–AC3 hold with `lefty` too: the bar and the names are on the right.
- [x] AC6 (TICKET-041): without a capo the rendered markup is unchanged and all existing tests pass unmodified.
- [x] AC7: the `Fretboard.svelte` row of `CONTEXT.md` matches; `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC3, AC5, AC6: server render, `src/lib/Fretboard.test.ts`; the inverse with last fret 19 in `src/lib/neck.test.ts`.
- AC4: assert in the render test that the capo sets the scale and that no capo sets none. Check the size once in the browser by hand or by a throwaway script and note the numbers; do not add a browser test for it. A share link with a capo opens such a view if P6-04 is in place.

## Files likely touched
- `src/lib/Fretboard.svelte`, `src/lib/Fretboard.test.ts`, `src/lib/neck.ts`, `src/lib/neck.test.ts`, `CONTEXT.md`

## Out of scope
- The capo select (P6-07), the shape name in the heading (P6-08), the user guide (P6-07).
- Drawing the part of the neck behind the capo.

## Notes

- Decided: the scale is the CSS variable `--neck-scale` in a `style` attribute that only a capo sets; `width` and `min-width` multiply by it and default to 1, and the print rule still sets `min-width: 0`.
- Decided: the bar is dark with a `--wire` outline, because the × of a muted string is drawn on it in the light inlay colour.
- Decided: a neck wider than its column is scrolled to the nut again when its length changes, because taking a capo off would otherwise leave a left-handed nut out of view.
- Decided: a shorter left-handed neck stays at the left edge of its column, because the ticket names no alignment.
- Regions, windows and Practice ranges beyond the last fret are not cut here: P6-06 and P6-07 keep them within it.
- AC4 measured in Chromium with a throwaway script on the production build, capo 0, 2, 5 and 11, both orientations. One fret: 44.8 px at a 1600 px window for every capo; 39.4 px at 1300 and 700 px (scrolling, nut in view) for every capo. The neck is 1182 / 1092 / 958 / 689 px wide at 1600. Print media at 1040 px: 1040 / 961 / 843 / 607 px in a 1040 px column.
- AC6: a script outside the repository rendered 96 cases without a capo (all presets, both orientations, with and without a region and badges) before and after; without comments and the `svelte-…` hash the output is identical.
- No existing test was changed; `Fretboard.test.ts` gained tests, a type import and an optional `tuning` in the props of `drawNeck`.
- Tester r1, AC to test (FT = `src/lib/Fretboard.test.ts`):
- AC1: FT "with capo 5 the neck ends at fret 19"; `neck.test.ts` "with last fret 19 ..."; pointer on the component: ADDED `e2e/app.spec.ts` "with capo 5 a drag to the far end of the neck stops at fret 19 ...".
- AC2: FT "with capo 2 a labelled bar lies at fret 0 ..." and "with capo 2 the open strings have their sounding names".
- AC3: FT "inlays stay at their physical frets, none on or behind the capo".
- AC4: FT "a capo scales the drawing ..." and "without a capo there is no bar and no scale ..."; screen and print sizes measured by hand (above).
- AC5: FT AC1-AC3 tests run with `lefty` both ways; the ADDED browser test covers both orientations.
- AC6: FT "without a capo there is no bar and no scale ..."; earlier tests in FT, `neck.test.ts` and `e2e/` unchanged.
- AC7: `CONTEXT.md` row read against the component; gate r1: check ok, 969 unit and 69 browser tests pass.

### Deferred findings
- correctness/C1 minor 0.6 src/lib/Fretboard.svelte:128: No test proves that the component's pointer mapping uses the shortened neck, the "pointer at the far end gives fret 19" part of AC1 and AC5; the code itself is correct.
