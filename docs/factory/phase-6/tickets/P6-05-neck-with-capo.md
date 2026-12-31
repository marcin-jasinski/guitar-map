---
id: P6-05
title: Draw the neck with a capo
status: ready
plan_tasks: [6.4]
decisions: []
spec: []
worker: implementer
depends_on: [P6-01, P6-03]
size: M
issue:
commit:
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
- [ ] AC1 (TICKET-041): with capo 5 nothing is drawn above fret 19: 20 fret numbers (0–19), no dot, line or click zone beyond, and a pointer at the far end gives fret 19.
- [ ] AC2 (TICKET-041): with capo 2 the neck shows a bar at fret 0 labelled "Capo 2", and the open strings of standard tuning read F♯ B E A C♯ F♯ from the lowest.
- [ ] AC3 (TICKET-041): with capo 2 the first inlays are at relative frets 1, 3, 5 and 7 and the double one at 10; with capo 5 none is drawn for frets 3 and 5.
- [ ] AC4: with a capo one fret is as wide on the screen as without one, also on a narrow screen that scrolls, and the neck still fits a printed page.
- [ ] AC5: AC1–AC3 hold with `lefty` too: the bar and the names are on the right.
- [ ] AC6 (TICKET-041): without a capo the rendered markup is unchanged and all existing tests pass unmodified.
- [ ] AC7: the `Fretboard.svelte` row of `CONTEXT.md` matches; `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC3, AC5, AC6: server render, `src/lib/Fretboard.test.ts`; the inverse with last fret 19 in `src/lib/neck.test.ts`.
- AC4: assert in the render test that the capo sets the scale and that no capo sets none. Check the size once in the browser by hand or by a throwaway script and note the numbers; do not add a browser test for it. A share link with a capo opens such a view if P6-04 is in place.

## Files likely touched
- `src/lib/Fretboard.svelte`, `src/lib/Fretboard.test.ts`, `src/lib/neck.ts`, `src/lib/neck.test.ts`, `CONTEXT.md`

## Out of scope
- The capo select (P6-07), the shape name in the heading (P6-08), the user guide (P6-07).
- Drawing the part of the neck behind the capo.

## Notes
