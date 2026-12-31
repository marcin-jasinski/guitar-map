---
id: P6-01
title: Draw the neck mirrored for left-handed players
status: done
plan_tasks: [6.1]
decisions: []
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: 1be420b
fix_rounds: 0
---
## Goal
`<Fretboard>` takes a `lefty` prop. With it on, the nut is on the right and the frets run left, everything placed by x follows, and a pointer still hits the cell under it. With it off nothing changes. No control sets the prop yet; P6-02 adds it.

## Context
Brief: `wayfinder/tickets/040-left-handed.md`.
- `src/lib/Fretboard.svelte` holds the geometry: `FRET_W` 46, `PAD_L` 46, `width = PAD_L + (LAST_FRET + 1) * FRET_W + 18` (1214), and `x(fret)`, the centre of a fret's cell. `y()` puts string 0, the lowest, at the bottom.
- Most things use `x()`, but some compute their own x: `cellAt()`, the wood, the window band, the fret lines, the strings' ends, the open-string names, the click zones, the marquee.
- `src/lib/export.ts` copies the drawn SVG for the SVG and PNG buttons, so a mirrored neck is exported mirrored without more work.
- Tests: `src/lib/Fretboard.test.ts` (server render).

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
- Mirror by changing the geometry: one function maps a fret to its x, and `cellAt()` uses its inverse. Never a CSS or SVG `scaleX(-1)`; it would mirror the text.
- String order from top to bottom does not change.
- Check everything positioned by x: board, nut, frets, inlays, open-string names (now right of the nut), fret numbers, window band, barre, badges, muted `×`, ghosts, guide-tone lines, marquee.

**Scope, local choices**
- The fret-to-x function and its inverse are pure and exported, so that Vitest can test them. Put them with the constants in a small new module, `src/lib/neck.ts`. Both take the last fret as an argument, because a capo will shorten the neck (P6-05). The inverse rounds to the nearest fret and clamps to 0 and the last fret, as `cellAt()` does now.
- Mirroring is `width - x`: fret 0 at 1168, fret 24 at 64.

**Traps**
- `x(f) + r` places the badges, and `text-anchor="end"` the open-string names: mirrored, the names need `start`. Keep the badge on the same side of its dot in both orientations, since it only decorates the dot.
- `x - FRET_W / 2` is the left edge of one cell in both orientations, but a rect over several frets (window band, marquee) starts at its *highest* fret when mirrored.
- The thick nut line is the one between frets 0 and 1. A fret line lies on the nut side of its fret, which is the right side when mirrored.
- With `lefty` off the markup must not change, so add no wrapper, class or attribute there.

## Acceptance criteria
- [x] AC1 (TICKET-040): with `lefty` off or absent the rendered fretboard markup is the same as before this ticket.
- [x] AC2 (TICKET-040): render tests with `lefty`: fret 0 has the largest x, fret 24 the smallest, and no `scale(-1` appears.
- [x] AC3 (TICKET-040): the fret-to-x mapping and its inverse round-trip for all 25 frets in both orientations.
- [x] AC4 (TICKET-040): with `lefty`, each item in the brief's list is at its mirrored place: the window band and the marquee cover the same frets as before, the open-string names start right of the nut, and the thick line is between frets 0 and 1.
- [x] AC5: `CONTEXT.md` and `README.md` list the new module, and the `Fretboard.svelte` row of `CONTEXT.md` names `lefty`.
- [x] AC6 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1: the existing tests in `Fretboard.test.ts` pass unchanged. Also compare by a command and record it in Notes: render the neck at the base commit and now, for a window, a marquee, a barre, ghosts, muted strings and guide lines, and compare the markup without comments (`<!--…-->`) and without the `svelte-…` class hash.
- AC2, AC4: server render in `Fretboard.test.ts`: read the `x`, `cx` and `width` values of the fret numbers, band, marquee, names and nut.
- AC3: `src/lib/neck.test.ts` (new). Add points between two centres and beyond both ends.
- Clicking and dragging in a mirrored neck are proven in the browser in P6-02, when a control exists.

## Files likely touched
- `src/lib/neck.ts` (new), `src/lib/neck.test.ts` (new), `src/lib/Fretboard.svelte`, `src/lib/Fretboard.test.ts`
- `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 6.1)

## Out of scope
- The setting, scrolling to the nut, and the arrow keys and buttons (P6-02). The capo (P6-05).
- `docs/USER_GUIDE.md`: nothing is visible to the user yet.
- Moving the title of an exported image: it stays at its left margin, 18 units left of the mirrored wood.

## Notes

- AC1 proven by a command: a script outside the repository rendered `Fretboard.svelte` through Vite's `ssrLoadModule` before the change (`src/` as at 55c03d4) and after it. Cases: window, marquee, barre, ghosts, muted strings, guide lines and an overlay with badges, in every preset tuning, with `lefty` absent and `false`. Without comments and the `svelte-…` hash, `cmp` finds the two outputs identical (sha1 d65d43f2… for both).
- Decided: `neck.ts` also exports `neckWidth(lastFret)`, because both the mirror and the viewBox need the width.
- Decided: the left edge of a run of cells is one helper in `Fretboard.svelte` (`leftEdge`), because the wood, the window band and the marquee all need it.
- No existing test was changed; `Fretboard.test.ts` only gained tests and two type imports.

AC to test mapping (tester, round 1; `F` is `src/lib/Fretboard.test.ts`):
- AC1: the earlier tests in F, unchanged; tester's own render comparison with 55c03d4, 72 cases (all preset tunings, `lefty` absent or `false`), no difference.
- AC2: F "lefty puts fret 0 rightmost and fret 24 leftmost, without mirroring the text".
- AC3: `src/lib/neck.test.ts` "every fret maps to an x and back", plus the between-centres and beyond-the-ends tests.
- AC4: F "lefty mirrors the board...", "...thick line...", "...open-string names...", "...window band and the marquee...", "...barre, the muted ×, the ghosts...", "a badge sits...", and ADDED "lefty puts the edges of the window band and the marquee on cell boundaries", "lefty mirrors every part of every note dot, open strings included".
- AC5: no test; checked by reading the diff of `CONTEXT.md` and `README.md`.
- AC6: gate run `P6-01.r1`: check clean, 908 unit and 65 browser tests pass.
