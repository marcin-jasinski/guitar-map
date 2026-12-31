---
id: P6-04
title: Read, save and name views that have a capo
status: done
plan_tasks: [6.3]
decisions: []
spec: []
worker: implementer
depends_on: [P6-03]
size: S
issue:
commit: 1eb48f6
fix_rounds: 0
---
## Goal
A favorite, the session, a share link and a backup can hold a tuning with a capo and give it back. Names and titles say "capo 2". The list of custom tunings never holds a capo, so a capo adds no duplicate to the picker.

## Context
Brief: `wayfinder/tickets/041-capo.md`. Since P6-03 `Tuning` has `capo?: number` and `theory.ts` exports `lastFret(tuning)`.
- `src/lib/store.svelte.ts`: `parseTuning`, `parseWindow`, `parseFrets` (serves pins and the Identify frets), `parseSnapshot`, `favoriteName`, `collectTuning`. All presently ignore a capo, or check against 24.
- `src/lib/backup.ts`: `parseBackup` reads custom tunings with `parseTuning`; `mergeBackup` compares tunings by their strings and pushes `{ ...tuning, name }`.
- The exported title is built from `tuning.name || autoLabel(tuning)` in four places: `src/App.svelte` (twice), `src/lib/Progression.svelte`, `src/lib/Practice.svelte`.
- `src/lib/share.ts` goes through `parseSnapshot`, so it needs no change.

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
- `parseSnapshot` accepts a capo of 1–11 and rejects anything else.
- `collectTuning` saves tunings **without** the capo, and comparing with presets ignores it. `favoriteName` adds "capo 2".

**Q07, what a capo limits** (answered by the brief)
- The window and the Identify frets are checked against `lastFret(tuning)`, and a view beyond it is refused.
- Pins keep their form check, 0–24: a pin that does not fit is kept, and `pinFits` ignores it. So the check of the Identify frets goes in `parseSnapshot`, beside the one of the string count, and not in the shared `parseFrets`.
- A capo is a whole number from 1 to 11; anything else refuses the view, `0` and `null` included. An absent field means no capo.
- Views without a capo parse exactly as before.

**Scope, local choices**
- "capo 2" is a part of its own after the tuning: `A — Standard — capo 2 — frets 5–9`. The exported title has it too. One helper in `theory.ts` that gives `Standard — capo 2` serves all five places.
- `parseTuning` also reads the custom tunings of a backup. `mergeBackup` must not add one with a capo to the picker: it adds the strings and the name only.

## Acceptance criteria
- [x] AC1 (TICKET-041): `parseSnapshot` accepts each capo from 1 to 11 and returns it. It refuses 0, 12, -1, 1.5, `"2"`, `null` and `true`, and never throws.
- [x] AC2 (Q07): with capo 5 a window up to fret 19 and an Identify fret 19 are accepted, and 20 is refused; a pin with fret 22 is accepted.
- [x] AC3 (TICKET-041): saving a favorite with a capo keeps it in the favorite and adds no tuning when the strings are a preset. Strings that are new are collected once, without the capo, whatever capo they were saved with.
- [x] AC4: a backup with a capo tuning in its list adds that tuning without the capo, or counts it as already here. Favorites with a capo survive export and import, and two that differ only in the capo are two.
- [x] AC5 (TICKET-041): `favoriteName` and the exported titles contain "capo 2" as above, and are unchanged without a capo.
- [x] AC6: a share link brings a capo back.
- [x] AC7: `CONTEXT.md` (the `store.svelte.ts` row; Favorite) matches.
- [x] AC8: all existing tests pass unmodified; `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC3, AC5: `src/lib/store.test.ts`; the helper in `src/lib/theory.test.ts`. AC4: `src/lib/backup.test.ts`. AC6: `src/lib/share.test.ts`.
- AC5 for a title: `src/lib/Practice.test.ts` or the helper's test plus reading the diff. No browser test here; P6-07 has one.

## Files likely touched
- `src/lib/store.svelte.ts`, `src/lib/backup.ts`, `src/lib/theory.ts`, with their tests; `src/lib/share.test.ts`
- `src/App.svelte`, `src/lib/Progression.svelte`, `src/lib/Practice.svelte` (titles only); `CONTEXT.md`

## Out of scope
- Refitting the window or the Identify frets when the capo changes (P6-06, P6-07). Shape names (P6-08): a favorite's name never holds one.
- Validating the data that `load()` reads from storage.

## Notes
- Decided: the shared helper is `tuningTitle` in `theory.ts`, because `TuningPicker.svelte` must keep matching its options by the name alone.
- Decided: a custom tuning in a backup with an invalid capo is skipped and counted as unreadable, because `parseTuning` refuses it like any other bad field.
- No existing test was changed; `share.test.ts` has one more entry in its table of views, and `theory.test.ts` one more import.
AC -> test mapping (tester, round 1; gate passes: check, 957 unit, 68 browser):
- AC1: store.test.ts "parseSnapshot gives back each capo from 1 to 11", "parseSnapshot refuses the capo %j"
- AC2: store.test.ts "with capo 5 a window may reach fret 19 and not 20", "... an Identify fret may be 19 and not 20", "... a pin beyond the neck is kept"
- AC3: store.test.ts "a favorite keeps its capo, ...", "new strings are collected once and without the capo, ...", "collectTuning says a preset with a capo is a preset, ..." (added)
- AC4: backup.test.ts "a tuning with a capo is added without it, ...", "favorites with a capo survive export and import, ...", "a backup entry with a capo or an Identify fret out of range is skipped and counted" (added)
- AC5: store.test.ts "a favorite name has the capo between the tuning and the frets"; theory.test.ts "a title names the capo after the tuning, ..."; the four title sites (App.svelte x2, Progression.svelte, Practice.svelte) use tuningTitle, checked by reading the diff (no render test: the title is not in the markup)
- AC6: share.test.ts table entry "tuning with a capo (TICKET-041)"
- AC7: CONTEXT.md diff (store.svelte.ts row, Favorite), read
- AC8: gate passes; no existing test changed beyond those named above
