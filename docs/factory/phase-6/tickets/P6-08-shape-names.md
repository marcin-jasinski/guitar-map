---
id: P6-08
title: Show the shape name with a capo, and close TICKET-041
status: done
plan_tasks: [6.4]
decisions: [D01]
spec: []
worker: implementer
depends_on: [P6-07]
size: S
issue:
commit: 17cea51
fix_rounds: 1
---
## Goal
With a capo, the heading of the Scale, Chord and Arpeggio tabs also names the shape, as in `A · G shape, capo 2`, and the progression rail shows the shape symbol beside each sounding one. This ticket closes TICKET-041.

## Context
Brief: `wayfinder/tickets/041-capo.md`. The capo works on every tab since P6-07; the picked root is the sounding one.
- `src/lib/store.svelte.ts`: `describeContent(content)` words a view. It is also used for exported titles, favorite names, the "No playable …" hint and `ScalesThatFit.svelte`.
- `src/App.svelte`: the `<h2>` of the sidebar tabs is `{describeContent(content)}` (about line 689); Identify has its own `<h2>`.
- `src/lib/Progression.svelte`: a rail entry shows the numeral and `chordSymbolOf(prog.key, ch)` (about line 314).
- `src/lib/theory.ts`: `chordSymbol(root, type, bass?)`, `pitchFromMidi`, `notePc`, and `TUNING_SPELLING`, which is private.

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
- When a capo is on, also show the shape name: heading "A · G shape, capo 2". The shape root is the sounding root minus the capo, spelled as in `TUNING_SPELLING`. Show it for chords, arpeggios and scales; in the progression rail show the shape symbol beside the sounding one.

**D01, the wording** (`docs/factory/phase-6/decisions/D01-…md`)
The heading is the unchanged `describeContent` text, then ` · `, the shape name, the word "shape" and `, capo N`. The shape name is the full chord symbol for chords and arpeggios and the root alone for scales. Without a capo the heading is exactly as today.

| Content | Heading at capo 2 |
|---|---|
| Plain chord | `A · G shape, capo 2`; `Am7 · Gm7 shape, capo 2` |
| Slash chord (one slot with a bass) | `A/C♯ · G/B shape, capo 2` |
| Overlay (2–3 slots): symbols without any bass, joined with ` + `, then "shapes" | `A + E · G + D shapes, capo 2` |
| Scale: root only | `A Major (Ionian) · G shape, capo 2` |
| Arpeggio: symbol without the word "arpeggio" | `Amaj7 arpeggio · Gmaj7 shape, capo 2` |

- `theory.ts`: export `shapeRoot(root: string, capo: number): string`, for example `pitchFromMidi(60 + notePc(root) - capo).note`. `TUNING_SPELLING` stays private. Roots spelled outside `ROOTS` (`C♭`, `E♯`) must work, because the rail passes them.
- `store.svelte.ts`, beside `describeContent`: export `describeShape(content: Content, capo?: number): string`. It returns `''` without a capo and for `progression` and `identify`; otherwise the suffix with its separator, for example ` · G shape, capo 2`.
- Chord: `chordSymbol(shapeRoot(s.root, capo), s.type, slots.length === 1 ? s.bass : undefined)`.
- The `<h2>`: `{describeContent(content)}{describeShape(content, tuning.capo)}`.
- Leave `describeContent` and `describeView` unchanged. Favorite names, the exported title, the "No playable …" hint and the `ScalesThatFit` buttons get no shape name.
- Rail: with a capo, beside the sounding symbol show `chordSymbol(shapeRoot(chordRoot(prog.key, ch), capo), ch.quality)` followed by the word "shape", so that text tells the two apart.

**Q08** (answered by the brief): Identify and Practice show no shape name.

## Acceptance criteria
- [x] AC1 (TICKET-041, D01): in standard tuning with capo 2 the A major chord is labelled "G shape", and each heading of the table reads as given.
- [x] AC2 (D01): an overlay whose slot keeps a bass shows no slash; C with capo 1 gives "B shape"; a root outside `ROOTS` gives the right shape root.
- [x] AC3 (TICKET-041): with capo 2 the rail shows `Gm7 shape` beside `Am7`; without a capo its markup is unchanged.
- [x] AC4 (TICKET-041): without a capo every heading is as before. Identify, Practice, favorite names and exported titles never hold a shape name.
- [x] AC5 (brief, "Done when"): `docs/USER_GUIDE.md` and `CONTEXT.md` (shape name in the glossary, the `store.svelte.ts` row) match.
- [x] AC6 (brief, "Done when"): every criterion of TICKET-041 is met. `wayfinder/tickets/041-capo.md` has its proven boxes ticked, ends with `## Resolution` (what changed; decisions taken, D01 and D02 and the local choices in the Notes of P6-03 to P6-08; manual checks still open: none) and has `status: closed`. Task 6.4 is ticked in `docs/plan.md`.
- [x] AC7: all existing tests pass unmodified; `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2, AC4: `src/lib/store.test.ts` (the headings; `''` without a capo, for `progression` and `identify`; `favoriteName` contains no "shape") and `src/lib/theory.test.ts` (`shapeRoot`).
- AC3: server render, `src/lib/ProgressionTab.test.ts`.
- The heading in the page: one assertion added to the A major step of `e2e/capo.spec.ts` (from P6-07). No new browser test.
- AC5, AC6: read the diff.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/store.svelte.ts`, `src/App.svelte`, `src/lib/Progression.svelte`, with their tests; `e2e/capo.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `docs/plan.md` (only the box of task 6.4), `wayfinder/tickets/041-capo.md`

## Out of scope
- A shape name in the Progression heading, the printed title or the "Open … in the Chord tab" labels.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.

## Notes
Risk named in D01: an overlay draws pitch classes, not fingerings, so "shapes" is slightly loose there. Accepted.
- Decided: with a capo the rail puts the shape name in its own `<span>`, because the entry's other parts are spans and get their style from that.
- Open: `e2e/capo.spec.ts` "another capo fits the window…" expects the heading `C Major (Ionian)` after a reload with capo 5. D01 makes it `C Major (Ionian) · G shape, capo 5`. This ticket does not name that assertion, so it is unchanged and the browser gate fails on it alone.
- Until that is settled, the gate box and `status: closed` in `041-capo.md` and the box of task 6.4 in `docs/plan.md` are left open.
Test mapping (tester, round 1):
- AC1: `store.test.ts` "…is headed…" table (every row of D01); `e2e/capo.spec.ts` "a capo moves the sound and the shapes…" (heading in the page).
- AC2: the same table (overlay row with a bass), `store.test.ts` "C with capo 1 is a B shape", `theory.test.ts` "the shape root is the sounding root less the capo…".
- AC3: `ProgressionTab.test.ts` "with a capo the rail names the shape beside the sounding chord".
- AC4: `store.test.ts` table (`''` without a capo, `favoriteName`, `describeView`) and "a progression and an Identify view have no shape name"; existing no-capo heading assertions in `e2e/`. Practice has no App heading. The `exportTitle` expression in `App.svelte` is unchanged and checked by reading only.
- AC5: diff read; met.
- AC6: not met yet: the gate box, `status: closed` and task 6.4 are open (see Open above).
- AC7: not met: `e2e/capo.spec.ts:127` still expects the heading without the shape name. With `C Major (Ionian) · G shape, capo 5` there (tried, then restored) both tests of that file pass.

### Deferred findings
- standards/S1 minor 0.85 CONTEXT.md:102: The "Shape name" glossary entry says chords get the full chord symbol "a slash bass included", which is not true of overlays; the entry does not mention their wording at all.

- Orchestrator, after round 1: D01 settles the one open question of the implementer. The assertion at `e2e/capo.spec.ts:127` (written in P6-07, before this feature) is named here as an allowed change: it expects the full new heading, `C Major (Ionian) · G shape, capo 5`. AC7 is read with this one exception; nothing else in existing tests changes.
- Fixer, round 1: changed one existing assertion, `e2e/capo.spec.ts:127` in "another capo fits the window…", from `C Major (Ionian)` to the exact full text `C Major (Ionian) · G shape, capo 5`. Reason: D01 adds the shape name to the heading while a capo is on. The full gate then passed (993 unit, 73 browser), so TICKET-041 is closed and task 6.4 is ticked; the "Open" and "Until that is settled" notes and the "not met" lines for AC6 and AC7 above no longer apply.
