---
id: P3-07
title: Add tempo and loop to scale and arpeggio playback, and close TICKET-033
status: done
plan_tasks: [3.4]
decisions: [D04, D05]
spec: []
worker: implementer
depends_on: [P3-03, P3-04, P3-05, P3-06]
size: M
issue:
commit: 06fdb4e
fix_rounds: 0
---
## Goal
Scale and arpeggio runs play at a chosen BPM and can loop, with even eighths across the laps. As the last ticket of the brief, this one also closes TICKET-033.

## Context
- `src/App.svelte`: `play()` builds the run with `playedPitches`, adds the way back down when `upDown` is on, and calls `playSequence(midis)`. The `playRow` snippet
  (Play/Stop and ↑↓) serves the Scale and Arpeggio tabs. `upDown` is one session-only state for both. `switchTab`, `openContent` and `loadView` stop playback.
- `src/lib/audio.svelte.ts`: `playSequence(midis, gap = 0.3)` schedules one run on the Transport, into its own output (P3-03). The progression player (P3-04, P3-06) already loops laps at
  absolute times; share its code where that is simple.
- `src/lib/transport.ts` (P3-05) has the pure function that rounds and clamps a typed BPM. The limits and `DEFAULT_BPM` are in `src/lib/progression.ts`.
- `e2e/fixtures.ts`: `played()` (time and playback rate of each sample) and the level reader. `e2e/playback.spec.ts` has the progression tests.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/033-tempo-metronome.md` is the project owner's settled decision; it beats the older specs under
  `wayfinder/guitar-map/` (such as "No duration" in `progressions-spec.md` §1). Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-033` where the reason is in the brief.
- No new runtime dependency, no backend, no new audio file. `Store.version` stays `1`; new stored fields are optional; `SCALES` and `CHORDS`
  keys are never renamed.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM), with all timing rules in `src/lib/transport.test.ts`; component markup through `svelte/server` `render`;
  browser behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
D05 refines D04 on two points: what `lap()` returns, and when the end-of-lap callback of an ↑↓ run comes. Below, D05 is already worked in.

**D04, changes during a scale loop** (`docs/factory/phase-3/decisions/D04-changes-during-a-scale-loop.md`)
- Decision: each lap of a scale or arpeggio loop reads everything again (notes, root, scale, position, selection, tuning, ↑↓ and BPM), so a change is heard from the
  next lap. The lap already sounding is not altered. The loop toggle is read at the end of each lap: off means playback ends there.

**D05, turnaround note in an ↑↓ loop** (`docs/factory/phase-3/decisions/D05-turnaround-note-in-up-down-loop.md`)
- Decision: the lowest note is played once where two ↑↓ laps meet. A lap followed by another leaves out its closing note, and the next lap's first note takes that slot. The
  final lap still ends on its first note.

Implementation notes of both:
- `playSequence(lap: () => { midis: number[]; gap: number; closes: boolean }, loop: () => boolean)`. The audio module knows nothing of `App` state.
- `App.lap()` builds the run as `play()` does today, reading state at call time, with `gap: 30 / bpm` and `closes: upDown` (the last note only returns to the first). It still returns the full
  run, and empty `midis` if `content.kind` is neither scale nor arpeggio. Do not detect `closes` by comparing pitches.
- `bpm` (100) and `loop` (false) are session-only `$state` beside `upDown`, shared by both tabs. Commit `bpm` on change only, rounded and clamped to 40–240; an empty field gets the last
  valid value back. Set the field's value yourself when the committed value did not change.
- Per lap: `shared = closes && midis.length > 1`; `period = shared ? midis.length - 1 : midis.length`. The length guard keeps a one-note run from having a zero-length lap.
- Schedule notes `0..period-1`, and the boundary callback at the absolute transport time `lapStart + period * gap`, using the values of the lap that is ending. Always schedule it, also with loop off, so the
  toggle works in both directions during a lap. In the callback:
  - `loop()` is true and the new `midis` is not empty: start the next lap at this absolute time;
  - otherwise, if `shared`: trigger the closing note, then set `sequencing = false` one `gap` later;
  - otherwise: set `sequencing = false`, without cutting the last note.
- Trigger the closing note, or the next lap's first note, directly with the callback's `time`: an event added at the same tick does not run. The closing note uses the values of the lap that is
  ending; the next lap's first note uses the new ones.
- Never start a first lap with no notes. Use `scheduleOnce`; do not set `transport.bpm`.
- Stop, a tab change and `loadView` cancel everything, including the boundary callback, the closing note and the final `sequencing = false`.
- `scheduleSequence` and the existing `audio.test.ts` timings do not change.

**The brief decides:** a BPM control (40–240, default 100, session-only) and a loop toggle on both tabs. Notes are eighths: `gap = 30 / bpm`, which at 100 BPM is exactly today's 0.3 s.

## Acceptance criteria
- [x] AC1 (TICKET-033): the Scale and Arpeggio tabs have a BPM control and a loop toggle, defaulting to 100 and off, shared by both tabs and not saved with a view.
- [x] AC2 (TICKET-033): notes are `30 / bpm` apart. At 100 BPM with loop off, playback is as today, ↑↓ included.
- [x] AC3: an out-of-range, fractional or empty BPM is corrected as on the Progression tab.
- [x] AC4 (D04): with loop on, laps follow each other with even spacing. A change of position and BPM during a lap leaves that lap as it is; the next has the new notes and spacing.
- [x] AC5 (D04): loop switched off during a lap finishes the lap, then the button returns to Play. Loop switched on during a lap makes another follow.
- [x] AC6 (D05): ↑↓ with loop on plays the lowest note once at the boundary, evenly spaced. With loop off, or switched off during the lap, the run ends on its first note. An upward loop plays every note of each lap.
- [x] AC7 (D05): a one-note run with ↑↓ and loop on repeats once per `gap` and stops when loop is switched off. A selection with no notes ends the loop, and never starts one.
- [x] AC8 (TICKET-033, D01): Stop, a tab change and loading a view end the loop; no further note starts.
- [x] AC9 (TICKET-033): existing `audio.test.ts` timings are unchanged.
- [x] AC10: `docs/USER_GUIDE.md` (Playback) describes BPM and loop for scales and arpeggios, and that changes are heard from the next lap. `CONTEXT.md` and `README.md` match the final modules.
- [x] AC11 (brief, "Done when"): every criterion of TICKET-033 is met. `wayfinder/tickets/033-tempo-metronome.md` has its proven boxes ticked (the manual check stays unticked), ends with `## Resolution` (what
      changed, decisions taken, manual checks still open) and has `status: closed`. Task 3.4 is ticked in `docs/plan.md`.
- [x] AC12 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Playwright, `e2e/playback.spec.ts`, after `loadAudio`, at a fast tempo, three tests at most. Compare notes by `rate` and spacing by `at`, with 10 ms tolerance:
  - AC4, AC5: loop on, change position and BPM during a lap, then loop off and wait for the Play button.
  - AC6, AC7: ↑↓ on a small dragged selection with few notes; then a selection with a single note. If a selection without notes can be made by dragging, check that the loop ends after the current lap.
  - AC8: Stop during a loop; the count of starts does not grow. The tab change can go in the same test.
- AC2: spacing at 100 BPM in one of these tests; AC1 and AC3 in the first one.
- AC9: the existing tests in `src/lib/audio.test.ts`, unchanged. AC10, AC11: read the diff. AC12: run the gate.
- "a scale run can be stopped" and "loading a favorite stops playback" in `e2e/app.spec.ts` must pass unchanged.

## Files likely touched
- `src/App.svelte`, `src/lib/audio.svelte.ts`
- `e2e/playback.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md`, `wayfinder/tickets/033-tempo-metronome.md`

## Out of scope
- A click, count-in or meter for scales; other note values than eighths; saving the BPM or loop of these tabs.
- Applying a change within the current lap.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.
- A map pointer for the brief (`map: null`), and other briefs.

## Notes
For the Resolution, check against the code and the Notes of P3-01 to P3-06, and include:
- Decisions D01–D05 (`docs/factory/phase-3/decisions/`) and the local choices named in the tickets.
- The default pace of a progression changed from 1.2 s to 2.4 s per chord, as the brief asks.
- Existing tests changed on purpose, each named with its reason (see the Notes of P3-04).
- Accepted limits: a change or toggle made in the last 0.1 s before its moment acts one step later; with ↑↓, loop switched on while the very last note sounds does not start another lap.
- Manual check still open, also for `REPORT.md`: by ear, looping has no audible gap, and click, chords and highlight feel together.

Implementation:
- Decided: BPM on these tabs is a number field without a slider, because the brief asks for a slider only on the Progression tab.
- Decided: the first lap is read when Play is pressed and later laps at each boundary, because an empty first lap must not start.
- Decided: the `CONTEXT.md` row for `Progression.svelte` now names its switches too (deferred finding S1 of P3-06), because AC10 asks that the module map match.
- No existing test was changed. All new tests are in `e2e/playback.spec.ts`:
  - AC1, AC3, AC4, AC5: "a scale loops in time, and a change of position or tempo is heard from the next lap".
  - AC2, AC6, AC7: "up and back down loops without repeating the lowest note, down to one note or none".
  - AC8: "Stop, a tab change and a favorite end a scale loop".
- AC9: `audio.test.ts` is unchanged and passes. AC10, AC11: read the diff. AC12: gate passed (check, 369 unit, 49 browser); the three new tests passed 18 of 18 with `--repeat-each=6`.

Tester, round 1 (AC → test; `L87`, `L139`, `L197` are the three new tests in `e2e/playback.spec.ts`, by their first line):
- AC1: L87 (defaults, both tabs, gone after reload); screenshot `.tmp/P3-07.r1.controls-{1600,390}.png`, nothing overlaps or is cut off.
- AC2: L139 (100 BPM, ↑↓, 0.3 s, ends on first note); `e2e/app.spec.ts` scale run tests.
- AC3: L87 (20, 119.6, 300, 300 again, empty).
- AC4: L87 (even laps; position and BPM from the next lap).
- AC5: L87 (loop on during a lap, off during a lap, whole laps only).
- AC6: L139 (boundary and closing note); L87 (upward laps complete).
- AC7: L139 (one note; no notes ends the loop and never starts one).
- AC8: L197.
- AC9: `src/lib/audio.test.ts`, unchanged.
- AC10, AC11: diff read. AC12: gate passed (369 unit, 49 browser).
- No test added. The three new tests passed 24 of 24 with `--repeat-each=8`.

### Deferred findings
- standards/S1 minor 0.65 src/lib/audio.svelte.ts:169: The new exported type for one lap of a scale or arpeggio is named `Run`, but in the project vocabulary a run is the whole playback and one pass is a lap.
