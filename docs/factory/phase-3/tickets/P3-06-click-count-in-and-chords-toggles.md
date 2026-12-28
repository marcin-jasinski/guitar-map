---
id: P3-06
title: Add the click, the count-in and the Chords toggle
status: done
plan_tasks: [3.2, 3.3]
decisions: [D01, D02, D03]
spec: []
worker: implementer
depends_on: [P3-03, P3-04, P3-05]
size: M
issue:
commit: b3fa678
fix_rounds: 0
---
## Goal
A progression can play with a metronome click, start after a one-bar count-in, and play without its chords. With *Chords* off and *Click* on, the
Progression tab works as a plain metronome.

## Context
- `src/lib/transport.ts`: `planLap({ chords, bpm, beatsPerBar, countIn })` gives one event per beat. Count-in beats have `beat < 1` and no `chord`; `accent` is true on beat 1 of each bar.
- `src/lib/audio.svelte.ts` (P3-03, P3-04): schedules the laps of a progression on the Transport, into an output of its own that Stop fades and discards. The step moves
  through `Tone.getDraw()`, separately from the strum. No click is made yet, and `countIn` is always off.
- `src/lib/Progression.svelte`: Play and ⟳, with the tempo and meter controls of P3-05 near them. `loop` and `layers` are session-only `$state` in the component.
- `e2e/fixtures.ts`: `played()` returns sample starts, and there is a level reader. Oscillators are not recorded.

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
**D01, Stop and ringing notes** (`docs/factory/phase-3/decisions/D01-stop-and-ringing-notes.md`)
- Decision: Stop cancels all pending events and quickly fades everything playback has started, the click included.
- Implementation notes: the click connects only to the run's own output, and is disposed with it.

**D02, highlight without strums** (`docs/factory/phase-3/decisions/D02-highlight-without-strums.md`)
- Decision: with *Chords* off, the highlighted chord still moves through the progression at each chord's start, exactly as with *Chords* on. The toggle only drops
  the strum. It does not depend on *Click*: with both off, playback is silent and the highlight still moves.
- Implementation notes: `planLap` takes no *Chords* flag. For each event with a `chord`, update the step whether or not *Chords* is on; strum only when it is on. The step does not
  move during the count-in. The user guide gets one sentence saying that with Chords off the highlighted chord still moves.

**D03, toggles during playback** (`docs/factory/phase-3/decisions/D03-toggles-during-playback.md`)
- Decision: *Click* and *Chords* take effect at once, from the next beat or strum. Every beat and strum of the lap is scheduled whatever the toggles say, and each callback reads
  its toggle when it fires. A strum already sounding rings out. *Count-in* is read at Play.
- Implementation notes: in `Progression.svelte`, session-only `$state` `click` (false) and `chordsOn` (true). Hand playback a getter, not the values. In the callback: strum if the event has a
  `chord` and `chordsOn` is true; click if the event is in the count-in or `click` is true. Lap length, strum times and durations do not depend on the toggles. *Chords* switched on in the
  middle of a chord waits for the next scheduled strum. The user guide says that *Click* and *Chords* act from the next beat or strum, and other changes from the next lap.

**The brief decides:** three toggles near Play, *Click*, *Count-in* (one bar, first lap only) and *Chords*, session-only, defaulting to off, off and on. The click is
synthesised with Tone, with no new audio file, and accented on beat 1 of each bar.

**Q09 (answered by the brief):** ⟳ keeps its meaning. Without it the metronome too ends after one lap; with it, it runs until Stop.

**Local choices already taken (smallest option)**
- The count-in always clicks, also when *Click* is off; a silent count-in would have no use.
- The sound of the click is the implementer's choice, but the accent must differ in pitch, not only in volume, so that a test can see it.

Implementation notes:
- `Tone.Synth` reuses a running oscillator when clicks overlap, so no new start is recorded, and it throws if a start is not later than the previous one. Keep the click
  well under 0.25 s (one beat at 240 BPM), or make a new source for each click.
- Recorder: patch `OscillatorNode.prototype.start` in the init script and keep these starts in their own list, with time and frequency (suggested helper: `clicks()`). Leave out oscillators
  of an `OfflineAudioContext`: the audio library uses them to probe the browser. `played()` still counts samples only.
- The toggles are buttons with `aria-pressed`, like ⟳. A "chord" button exists among the neck layers, so give the group a name of its own and check that existing locators still match one element.

## Acceptance criteria
- [x] AC1 (TICKET-033): *Click*, *Count-in* and *Chords* are near Play on the Progression tab, start as off, off and on, and are not saved with a favorite, link or session.
- [x] AC2 (TICKET-033): with *Click* on there is one click per beat, evenly spaced, also across a lap boundary, and the first beat of each bar is accented.
- [x] AC3 (TICKET-033): *Count-in* plays one bar of clicks before the first strum, in the first lap only, also with *Click* off. The highlighted chord does not move during it.
- [x] AC4 (TICKET-033, D02): with *Chords* off and *Click* on, it works as a plain metronome: clicks are recorded, no sample starts, and the highlight reaches the second chord.
- [x] AC5 (D03): *Click* and *Chords* switched during a lap act from the next beat or strum of that same lap, also without ⟳.
- [x] AC6 (TICKET-033, D01): Stop silences pending clicks and strums: none starts after Stop, also when Stop falls in the count-in. Stop, then Play at once, throws nothing.
- [x] AC7 (Q09): without ⟳ playback ends after one lap whatever the toggles say.
- [x] AC8: `docs/USER_GUIDE.md` describes the three toggles, when each takes effect, how to use the tab as a plain metronome (⟳ on, *Click* on, *Chords* off), and that the highlight still moves.
      `CONTEXT.md` covers the click in the audio row. Tasks 3.2 and 3.3 are ticked in `docs/plan.md`.
- [x] AC9 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Playwright, `e2e/playback.spec.ts`, after `loadAudio`, with short chords at a fast tempo, two or three tests:
  - AC3, AC2: *Count-in* on, *Click* off, ⟳ on: one bar of clicks, then the first strum one beat after the last click; no clicks in the second lap. Then with *Click* on,
    spacing across the lap boundary and accents by frequency.
  - AC4, AC5, AC7: without ⟳, switch *Chords* off and *Click* on during the lap; clicks follow and no further strum starts in it. Then the plain metronome from Play.
  - AC6: Stop during the count-in and during a lap; the lists of starts do not grow. Play again at once.
- AC1: Vitest with `svelte/server` `render` in `src/lib/ProgressionTab.test.ts` for the defaults; that they are not saved is read in the diff.
- AC8: read the diff. AC9: run the gate.

## Files likely touched
- `src/lib/audio.svelte.ts`, `src/lib/Progression.svelte`, `src/lib/ProgressionTab.test.ts`
- `e2e/fixtures.ts`, `e2e/playback.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `docs/plan.md`

## Out of scope
- Drums, bass lines, swing, subdivisions of the beat, tap tempo, a volume control for the click.
- A toggle to keep the highlight still; a click on the Scale and Arpeggio tabs.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.

## Notes
Accepted limit (D03): callbacks run about 0.1 s ahead of the sound, so a switch made just before a beat acts one beat or strum later.
- Decided: the click is a new `ToneOscillatorNode` per beat (1000 Hz, accent 1500 Hz, about 50 ms), because a new source avoids the `Tone.Synth` limits named above.
- Decided: `playProgression` takes one `toggles` getter (`loop`, `click`, `chords`) in place of the `loop` getter, because all three are read while playing.
- Decided: the toggle group is named "Metronome", so "Chords" is told apart from the "chord" neck layer.
- `e2e/fixtures.ts`: `press` now counts clicks as well as samples; existing tests play no clicks, so what they check is unchanged. No existing test was changed.
- AC1: `ProgressionTab.test.ts` "Click and Count-in start off, Chords starts on"; not saved: component `$state` only.
- AC2, AC3: `playback.spec.ts` "the count-in clicks one bar before the first lap only, and Click marks every beat".
- AC4, AC5, AC7: `playback.spec.ts` "Click and Chords act within the lap, and Click alone is a plain metronome".
- AC6: `playback.spec.ts` "Stop silences pending clicks, in the count-in and in a lap".
- Manual check (brief): by ear, looping has no audible gap, and click, chords and highlight feel together.
- Tester r1, AC to test: AC1 `ProgressionTab.test.ts` (defaults) and, added, the reload check ending "Stop silences pending clicks" (not saved with the session); favorites and links by the diff.
- Tester r1: AC2, AC3 the count-in test; AC4, AC5 "Click and Chords act within the lap"; AC6 "Stop silences pending clicks" (the `pageerror` check of `fixtures.ts` covers "throws nothing").
- Tester r1: AC7 added at the end of "Click and Chords act within the lap": no ⟳, Count-in on, Click and Chords off (also D02 with both off). AC8 by the diff; AC9 by the gate.

### Deferred findings
- standards/S1 nit 0.55 CONTEXT.md:46: The module-map row for `Progression.svelte` still lists only the tempo, beats-per-bar and chord-length controls, although this change adds the Click, Count-in and Chords toggles to that component.
