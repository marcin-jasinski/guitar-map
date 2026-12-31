---
id: P1-05
title: Ignore and report pinned voicings that no longer fit, and close TICKET-032
status: done
plan_tasks: [1.5]
decisions: []
spec: []
worker: implementer
depends_on: [P1-01, P1-02, P1-03, P1-04]
size: M
issue:
commit: ee184bc
fix_rounds: 0
---
## Goal
A pinned progression voicing that no longer plays its chord, after a change of tuning, string count or
tonality, is ignored: the chord gets an automatic voicing and a soft note below the neck names it. The
pin is kept, so undoing the change brings it back. As the last ticket of the brief, this one also closes TICKET-032.

## Context
- `src/lib/progression.ts`: `Chord.pin?: (number | null)[]` holds one fret per string, low to high, `null` = muted.
  `solveChain(prog, tuning): Voicing[]` picks one voicing per chord. It trusts a pin blindly:
  `ch.pin ? [ch.pin] : chordCandidates(tuning, prog.key, ch)`, and `pinned: ch.pin !== undefined`. Its doc comment
  says "`Voicing.pinned` echoes `chords[i].pin`", which stops being true.
- Helpers available there: `chordNotesOf(key, ch)` (notes with `pc`), `chordRoot(key, ch)`, `chordSymbolOf(key, ch)`,
  `notePc`, `fretMidi(tuning, string, fret)`, `LAST_FRET` (24).
- `src/lib/Progression.svelte` derives `voicings` from `solveChain` and shows soft notes below the neck as
  `<p class="warn">` (`awkward`, `pinWarn`). `pinWarn` reports pins *dropped* by `changeRoot`; that is a different case.
  The "· pinned" text and the Clear button already follow `currentVoicing.pinned`.
- `parseSnapshot` (P1-02) keeps stale pins on purpose, so they also survive a refresh (P1-03).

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
No panel decision applies. Brief §5 decides:
- Treat a pin as absent unless its length equals the string count, every fret is `null` or on the neck (an integer
  0–`LAST_FRET`), and its sounded pitch classes are all chord tones including the root. Return `pinned: false` for such a chord.
- Do not delete the pin: going back to the old tuning revives it.
- Below the neck, show a soft note naming the chords whose pin is currently ignored.
- Transposition in `changeRoot` (and `shiftPins`) stays as it is.

Implementation notes:
- Write the rule as one pure function in `progression.ts`, for example `pinFits(tuning, key, chord)`, and use it in `solveChain`.
- A pin need not contain every chord tone; automatic voicings may omit some too. An all-muted pin does not sound the root, so it does not fit.
- The component can find ignored pins with `ch.pin && !voicings[i].pinned`. The wording is a local choice, for example
  "Pinned voicing ignored on G7: it doesn't fit this tuning or key. It comes back if you undo the change."

## Acceptance criteria
- [x] AC1 (brief §5): a stale pin is ignored after a tuning change, a string-count change and a tonality change. For each,
      `solveChain` returns `pinned: false` and an automatic voicing with the right number of strings that contains only chord tones.
- [x] AC2 (brief §5): in each of the three cases the pin works again when the change is reverted: `pinned: true` and the
      same frets. `solveChain` does not modify the progression.
- [x] AC3 (brief §5): a pin with a fret off the neck, with a note foreign to the chord, or without the root is ignored.
- [x] AC4 (brief §5): below the neck a soft note names every chord whose pin is ignored, and only those. With no
      ignored pin there is no such note.
- [x] AC5: a pin that fits behaves as before, and the `shiftPins` tests pass unchanged.
- [x] AC6: `docs/USER_GUIDE.md` explains that a pinned voicing that no longer fits is ignored, reported, and comes back
      when the change is undone. `CONTEXT.md` says it where pins or the progression voicings are described (add a short glossary line if there is none).
- [x] AC7 (brief, "Done when"): `wayfinder/tickets/032-bug-fixes.md` ends with `## Resolution` (what changed, decisions taken,
      manual checks still open), has `status: closed`, and its criteria that are proven are ticked. In `docs/plan.md` the
      tasks 1.1–1.5 are ticked.
- [x] AC8 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC3, AC5: Vitest, `src/lib/progression.test.ts`. Checked examples:
  - `[null, null, 9, 10, 8, 10]` is G7 (B F G D) in standard tuning. In DADGAD it sounds B F F C, so it is stale. On
    "7-string standard" its length is wrong. Drop D changes only the muted low string, so there it still fits; do not use it as the stale case.
  - For tonality use degree 3, 6 or 7: the roots of degrees 1, 2, 4 and 5 are the same in major and natural minor.
    `[0, 2, 2, 0, 0, 0]` is E minor, degree 3 `minor` in C major; in C minor degree 3 is rooted on E♭, so the pin is stale.
- **Existing test to change:** "a pin is a fixed column — the chain honours it and echoes pinned" pins
  `[null, null, 10, 9, 8, 8]` on G7. That sounds C E G C, which is C major, so the new rule rightly ignores it
  (question Q04, answered by brief §5). Replace only the pin, with `[null, null, 9, 10, 8, 10]`, keep the assertions, and
  name the change in Notes. No other existing test should change.
- AC4: Vitest with `svelte/server` `render`, `src/lib/Progression.test.ts` (new): render `Progression.svelte` with a
  progression content holding a stale pin and check that the note names the chord; render a fitting pin and check that there is no note. No new browser test is needed.
- AC6, AC7: read the diff. AC8: run the gate.

## Files likely touched
- `src/lib/progression.ts`, `src/lib/progression.test.ts`
- `src/lib/Progression.svelte`, `src/lib/Progression.test.ts` (new)
- `docs/USER_GUIDE.md`, `CONTEXT.md`
- `wayfinder/tickets/032-bug-fixes.md`, `docs/plan.md`

## Out of scope
- Deleting, repairing or transposing stale pins; any change to `shiftPins` or `changeRoot`.
- Making `parseSnapshot` reject stale pins.
- Marking ignored pins in the rail, or a button to remove them.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.
- A map pointer for the ticket (`map: null`), and files of other briefs.

## Notes
For the Resolution, check these against the code and the earlier tickets' Notes
(`docs/factory/phase-1/tickets/P1-01` to `P1-04`), and include them:
- Decisions taken in the run (full text in `docs/factory/phase-1/decisions/`): D01, a chord slot's root may be any name the
  spelling engine produces, everything else must be in `ROOTS`; D02, a muted inner string blocks a barre as an open one
  does; D03, a foreign bass counts as a pitch class when deciding on the one-mute search.
- Consequence for the owner: chord favorites store a shape *index*, and new shapes are added in neck order, so an old
  favorite of a 7th or shell chord can open on another shape of the same chord. In the planner's prototype G7's third shape went from
  `x-x-5-7-6-7` to `3-5-3-4-3-3`. Triads get no interior-mute shapes. This also belongs in the run's `REPORT.md`.
- Existing tests changed on purpose, with reasons, across P1-01 to P1-05.
- Known limits: a change made less than about 300 ms before a refresh may be lost; two browser tabs share one session.
- Manual checks: the brief lists none.
- Changed existing test (`progression.test.ts`): "a pin is a fixed column — the chain honours it and echoes pinned" pins
  `[null, null, 9, 10, 8, 10]` instead of `[null, null, 10, 9, 8, 8]`, which sounds C major, not G7 (Q04, brief §5). Assertions unchanged.
- Decided: the component test is `src/lib/ProgressionTab.test.ts`, because `Progression.test.ts` is the same file as
  `progression.test.ts` on a case-insensitive disk (Windows).
- AC1, AC2 -> `progression.test.ts` "a pin gone stale after a %s change is ignored, and works again once reverted" (tuning, string-count, tonality).
- AC3 -> `progression.test.ts` "a pin with %s is ignored". AC5 -> "a pin is a fixed column ...", "a pin need not hold every chord tone ...", `shiftPins` tests unchanged.
- AC4 -> `ProgressionTab.test.ts` (three tests). AC6, AC7: read the diff. AC8: the gate.
- G7's third shape before and after P1-04 was checked by running both versions of `view.ts`: `x-x-5-7-6-7`, now `3-5-3-4-3-3`.
- Tester r1, AC map: AC1, AC2 -> `progression.test.ts` "a pin gone stale after a %s change ..." (3 cases); AC3 -> "a pin with %s is ignored" (8 cases, 2 added: fret 25, one string too many).
- AC4 -> `ProgressionTab.test.ts` (4 tests, 1 added: string-count and tonality reported). AC5 -> "a pin is a fixed column ...", "a pin need not hold every chord tone ...", the two `shiftPins` tests.
- AC6, AC7 -> diff read (brief ticks checked against `TuningPicker`, `store`, `view`, `progression`, `ProgressionTab` tests and `e2e/app.spec.ts`). AC8 -> gate: check, 236 unit, 16 e2e pass.
