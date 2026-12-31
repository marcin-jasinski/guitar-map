---
id: P1-01
title: Number picker strings from the high string and load favorites without a stale selection
status: done
plan_tasks: [1.1, 1.2]
decisions: []
spec: []
worker: implementer
depends_on: []
size: S
issue:
commit: fc25610
fix_rounds: 0
---
## Goal
The tuning picker numbers strings the way the fretboard does: the high string is 1. Loading a favorite
always shows its complete saved view: any neck selection is cleared and any running playback stops,
on every tab and from every place a favorite can be loaded.

## Context
**String numbers (brief §1).** `src/lib/TuningPicker.svelte` lists rows highest string first. Each row
carries `index`, the position in `tuning.strings` (0 = lowest string), and prints `index + 1` in four
places: the visible `.num`, and the `aria-label`s "String N note", "String N octave", "Remove string N".
So standard low E reads "string 1", while `src/lib/Fretboard.svelte` calls it string 6. The comment above
`rows` ("The number still counts up from the lowest string…") describes the old behaviour.

**Favorite load (brief §2).**
- `src/App.svelte`, `loadFavorite(f)` sets tuning, content, window, labels and display. It neither clears
  the component's `selection` (`NeckSelection | null`) nor calls `stopSequence()` (already imported from
  `./lib/audio.svelte`; it stops scale and arpeggio runs). `selection` belongs to App and survives a tab
  switch, so it can be set even while the Progression tab is showing.
- `src/lib/Progression.svelte` holds its own `selection` and its own timer playback, stopped by
  `stopProgression()`. It calls the `onLoad` prop (App's `loadFavorite`) from two places: the "Saved"
  group of the "Load a progression" select, and `<Favorites {snapshot} {onLoad} />`.
- Loading a progression over a progression keeps the component mounted, so its selection and timers
  survive; the old timers go on moving `prog.step`. Loading another kind unmounts it, and `onDestroy`
  already stops playback.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/032-bug-fixes.md` is the project owner's settled decision; it beats the older
  specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-032 §N` where the reason is in the brief.
- No new runtime dependency, no backend. `Store.version` stays `1`; `SCALES` and `CHORDS` keys are never renamed.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server`
  `render`; browser behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries.
- Change an existing test only where named below; list each changed test in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
No panel decision applies. The brief decides:
- Number rows `tuning.strings.length - index`, in the visible number and in all three `aria-label`s. Row
  order (highest first) does not change. Correct the stale comment.
- Clear the selection on every favorite load, on both paths (App and Progression). Stop any running playback too.

Suggested shape: in `loadFavorite`, `stopSequence()` and `selection = null`. In `Progression.svelte`, one
local function that calls `stopProgression()`, sets `selection = null`, then calls `onLoad(f)`, used by both load paths.

## Acceptance criteria
- [x] AC1 (brief §1): in standard tuning the picker labels low E "String 6" and high E "String 1"; the
      lowest string of a 7-string is "String 7". The visible number and the note, octave and remove labels
      all agree, and rows are still listed highest string first.
- [x] AC2 (brief §2, proven in the browser): loading a favorite with a selection active shows the complete
      saved view, on all four tabs (scale, chord, arpeggio, progression).
- [x] AC3 (brief §2): on the Progression tab, AC2 holds both for the Favorites panel and for the Saved
      group of the "Load a progression" select, when a progression is loaded over a progression.
- [x] AC4 (brief §2): loading a favorite stops running playback: a scale run, and a playing progression.
- [x] AC5: `docs/USER_GUIDE.md` says in "Tuning" that string 1 is the highest string, as on the neck, and
      in "Favorites" that loading clears a custom region and stops playback.

## Test plan
- AC1: Vitest, `src/lib/TuningPicker.test.ts`. Two existing tests pin the old numbering and must change:
  "numbering still counts up from the lowest string, matching the fretboard" (rename it; the numbers top
  row down become `[1, 2, 3, 4, 5, 6]`) and "a seven-string tuning lists all seven" (`[1, …, 7]`).
  Also assert that the bottom row pairs "String 6" with E2, and check the octave and remove labels and the visible number.
- AC2, AC3: Playwright, `e2e/app.spec.ts`. For each tab: save the view, count the dots
  (`neck(app).getByRole('button')`), drag a region with `drag()`, check that "Showing strings …" is visible,
  load the favorite, then expect that text gone and the full count back. Keep it to one or two tests
  (a loop over tabs with `test.step` is fine). Every saved view adds a "Load this view" button, so pick the right one.
- AC4: Playwright, with `loadAudio()` first. Start "▶ Play scale", load, expect "▶ Play scale" again; start
  "▶ Play progression", load a saved progression, expect "▶ Play progression" again.
- AC5: read the diff.

## Files likely touched
- `src/lib/TuningPicker.svelte`, `src/lib/TuningPicker.test.ts`
- `src/App.svelte`, `src/lib/Progression.svelte`
- `e2e/app.spec.ts`
- `docs/USER_GUIDE.md`

## Out of scope
- Changing the row order, the order of `tuning.strings`, or `Fretboard.svelte`'s numbering.
- Clearing the selection on a tab switch, a bridge ("Open … in the Chord tab") or a preset progression; those are not favorite loads.
- Saving the selection with a favorite.
- Session restore (P1-03) and stale pins (P1-05).
- Closing TICKET-032 (P1-05 does it).

## Notes
- Changed test in `TuningPicker.test.ts`: "numbering still counts up from the lowest string, matching the fretboard" is now "strings are numbered from the highest, matching the fretboard". Brief §1 reverses the numbering it pinned; it also covers the visible number, the octave and remove labels, and "String 6" = E2.
- Changed test in `TuningPicker.test.ts`: "a seven-string tuning lists all seven" expects 1 to 7 from the top row, for the same reason.
- Decided: the playback browser test turns on "Up and back down" and "Loop", because a short run could end by itself and hide a missing stop.
- AC1 -> `src/lib/TuningPicker.test.ts`: "strings are numbered from the highest, matching the fretboard", "a seven-string tuning lists all seven".
- AC2 -> `e2e/app.spec.ts`: "loading a favorite clears the selection, on every tab"; "a favorite load also clears a region dragged on another tab" (added by tester).
- AC3 -> `e2e/app.spec.ts`: "loading a favorite clears the selection, on every tab", progression step (Favorites panel and Saved group).
- AC4 -> `e2e/app.spec.ts`: "loading a favorite stops playback" (tester added the Saved group path).
- AC5 -> read of the `docs/USER_GUIDE.md` diff ("Tuning", "Favorites").
