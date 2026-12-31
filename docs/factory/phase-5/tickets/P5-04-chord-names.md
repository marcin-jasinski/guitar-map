---
id: P5-04
title: Name the chord on the Identify tab, and close TICKET-036
status: done
plan_tasks: [5.2]
decisions: [D01]
spec: []
worker: implementer
depends_on: [P5-01, P5-02, P5-03]
size: M
issue:
commit: 5cef28a
fix_rounds: 0
---
## Goal
The Identify tab shows the best chord name large and the others as "also", and each opens in the Chord tab. The dots, the exported title and the favorite's name follow the best match. As the last ticket of the brief, this one also closes TICKET-036.

## Context
Brief: `wayfinder/tickets/036-chord-identifier.md` ("Output").
- `src/lib/identify.ts` (P5-01): `identifyFrets(tuning, frets)` returns the matches, best first, each `{ root, type, bass?, omits }`.
- Identify tab (P5-03): content `{ kind: 'identify', frets }`, neutral dots named by note, the heading shows the frets through `describeContent`, string selects "String N fret", Clear and Play.
- `src/lib/view.ts`: `noteMap(content, mode)` for a chord with one slot gives note names, role colours and the bass badge `B`. A match has the form of a slot.
- `src/lib/store.svelte.ts`: `describeContent(content)`, `favoriteName(snapshot)`. `src/lib/theory.ts`: `chordSymbol(root, type, bass?)`, `pitchFromMidi`.
- `src/App.svelte`: `openContent(c)` parks the current content and opens another tab at its first shape (P5-02); `exportTitle` and the legend; `@media print` hides `aside` and `.hint`.
- `src/lib/ScalesThatFit.svelte` and its test are the example of a small list component with a callback, tested through a server render.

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
**Brief**
- The best name large, the rest as "also". Each has "Open in Chord tab" via `openContent`, with the match's root, type and bass.
- Dots take the best match's names and role colours, or neutral ones without a match.
- With fewer than 3 different notes say "Add at least three different notes"; with no match, list the notes and "No common chord name fits".

**D01, name of identify content** (`docs/factory/phase-5/decisions/D01-name-of-identify-content.md`)
- Decision: the page heading of an Identify view is its frets alone, `x-3-2-0-1-0`. The exported title and the default favorite name put the best match in front: `C (x-3-2-0-1-0) — Standard`. Without a match they use the frets alone: `x-3-2-0-1-0 — <tuning>`. The signature of `describeContent` does not change.
- `src/lib/store.svelte.ts`: add `export const describeView = (content: Content, tuning: Tuning): string`. For identify with a match `m`, the first of `identifyFrets`, return `` `${chordSymbol(m.root, m.type, m.bass)} (${describeContent(content)})` ``. In every other case return `describeContent(content)`.
- `favoriteName`: its first part becomes `describeView(f.content, f.tuning)`. No fret range is added for identify.
- Leave "(no 5th)" out of these names: `G7 (3-x-3-4-x-x) — Standard`. The tab still shows it beside the match.
- `src/App.svelte`: `exportTitle` becomes `` `${describeView(content, tuning)} — ${tuning.name || autoLabel(tuning)}` ``. The `<h2>` keeps `describeContent(content)`. `exportName` needs no change.
- Keep the large best name out of the elements hidden in `@media print`: the printed heading holds only frets.

**Scope, local choices**
- A match without its 5th says so beside its name: "G7 (no 5th)".
- The names go in a small component, such as `src/lib/ChordNames.svelte` with `tuning`, `frets` and a callback, near the neck and not in the sidebar.
- The buttons all read "Open in Chord tab"; give each an accessible name that starts with that text and adds the chord.
- The list of notes without a match: each different note once, low to high, spelled by `pitchFromMidi`.
- Legend: as for one chord when there is a match. Without one, no role colours are listed.

## Acceptance criteria
- [x] AC1 (TICKET-036): the tab shows the best name large and the other matches as "also", in the order of `identifyFrets`. `3-x-3-4-x-x` reads "G7 (no 5th)".
- [x] AC2 (TICKET-036): with fewer than 3 different notes it says "Add at least three different notes"; with no match it lists the notes and says "No common chord name fits".
- [x] AC3 (TICKET-036): "Open in Chord tab" on any match opens the Chord tab with that root, type and bass alone, at its first shape. The frets are still there on return.
- [x] AC4 (TICKET-036): the dots have the best match's names and role colours, with the bass badge for a slash chord, and neutral ones without a match. Every dot keeps its text and ARIA label.
- [x] AC5 (TICKET-036): the same frets in DADGAD are named by their sounding notes, not as in standard tuning.
- [x] AC6 (D01): default favorite names are `C (x-3-2-0-1-0) — Standard`, and in DADGAD one that starts with `C9 (`. With no match, too few notes or all muted (`x-x-x-x-x-x — Standard`) they hold the frets alone. The names of all other content kinds are unchanged.
- [x] AC7 (D01): the exported title reads like the favorite's name, the page heading shows the frets alone, and the best name is visible in print.
- [x] AC8 (TICKET-036, in the browser): the whole tab works from the keyboard: open it, set a string, strum, clear, open a match in the Chord tab.
- [x] AC9: `docs/USER_GUIDE.md` describes the names, the messages, "no 5th", the link and what a favorite is called. `CONTEXT.md` has the chord match as a term and names a new component, and so does the layout table in `README.md`.
- [x] AC10 (brief, "Done when"): every criterion of TICKET-036 is met. `wayfinder/tickets/036-chord-identifier.md` has its proven boxes ticked, ends with `## Resolution` (what changed, decisions taken, manual checks still open: none) and has `status: closed`. Task 5.2 is ticked in `docs/plan.md`.
- [x] AC11 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2, AC5: server render of the component, `src/lib/ChordNames.test.ts` (new).
- AC4: `src/lib/view.test.ts`, on whatever pure function gives the dots.
- AC6: `src/lib/store.test.ts`: the names above, `0-3-2-0-1-0` starting with `C/E (`, `G7 (3-x-3-4-x-x) — Standard`, 6 frets on a 4-string tuning without a throw, and `describeContent` giving the frets alone when there is a match.
- AC3, AC8: one Playwright test in `e2e/identify.spec.ts`, using the keyboard only: from `x-3-2-0-1-0` open string 6, read C/E, strum (six samples started, by `played()`), open the match in the Chord tab with its bass and "Shape 1 of", go back, clear, read the message.
- AC7: `exportTitle` by reading the diff; the print rule in the same Playwright test with `emulateMedia({ media: 'print' })`.
- AC9, AC10: read the diff.

## Files likely touched
- `src/lib/ChordNames.svelte` (new), `src/lib/ChordNames.test.ts` (new), `src/App.svelte`, `src/lib/store.svelte.ts`, `src/lib/store.test.ts`, `src/lib/view.ts`, `src/lib/view.test.ts`, `e2e/identify.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 5.2), `wayfinder/tickets/036-chord-identifier.md`

## Out of scope
- Opening the Chord tab on the very shape that was identified: it opens the chord at its first shape.
- "Add to overlay" from Identify, choosing another match for the dots, renaming favorites already saved.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those. Other briefs.

## Notes
For the Resolution, check against the code and the Notes of P5-01 to P5-03, and include:
- D01 (heading, title and favorite name) and D02 (`CHORDS` order in ties is the declared picker order; the owner may have expected C6/E before Am7/E).
- The reset of frets when the string count changes, and lists of another length refused on load.
- Links between tabs now start at the first shape or root, the older ones too (P5-02).
- Odd bass names such as E♭°7/D𝄫 come from the spelling rule of TICKET-030.
- The brief has `map: null`, so no map needs a pointer; its front matter is the tracker entry.
- Manual checks: the brief lists none.
- From P5-01 (note by the orchestrator): a lowest note that sounds again on another string, at any octave or the same pitch, is not tried as a foreign bass (F C E G gives C/F, F F C E G gives nothing). It follows the brief and a test pins it. State it in the TICKET-036 Resolution.
- Decided: the names go under the neck, because a list that grows above it would move the neck from under the pointer.
- Decided: on paper only the best name stays; "also", the messages and the buttons are hidden, because the printed page holds no controls.
- Decided: `fretMidis` is split out of `identifyFrets` and exported, because the list of notes without a match needs the same pitches.
- Test changed: `store.test.ts` "an Identify view is named by its frets alone, never with a fret range" expected the favorite name without the chord; AC6 (D01) changes it. It is now part of the `describe` "the name of an Identify view", with its window case kept.
- AC to test mapping (tester, round 1):
  - AC1: `ChordNames.test.ts` "best name stands apart", "single match", "without its 5th".
  - AC2: `ChordNames.test.ts` "asks for more notes" (3 cases), "notes that no name fits".
  - AC3: `e2e/identify.spec.ts` "whole tab works from the keyboard" (best C/E; ADDED an "also" match, C6/A, and the frets on return).
  - AC4: `view.test.ts` "with a match its dots", "bass of a slash chord", "without a match"; e2e checks the wiring in `App.svelte`.
  - AC5: `ChordNames.test.ts` "DADGAD"; `store.test.ts` "the chord follows the tuning".
  - AC6: `store.test.ts` describe "the name of an Identify view (TICKET-036)".
  - AC7: same e2e test (heading frets alone, best name visible in print; ADDED the title in the exported SVG).
  - AC8: same e2e test.
  - AC9, AC10: read in the diff (user guide, CONTEXT.md, README.md, plan task 5.2, TICKET-036 Resolution).
  - AC11: full gate.

### Deferred findings
- correctness/C1 minor 0.55 src/App.svelte:462: If a region was dragged on another tab, "Open in Chord tab" on Identify opens the chord clipped to that region, not at its first shape (AC3), and Identify gives no sign that a region is active.
