---
id: P3-04
title: Play progressions in time through the Transport
status: done
plan_tasks: [3.2]
decisions: [D01, D02]
spec: []
worker: implementer
depends_on: [P3-01, P3-02, P3-03]
size: L
issue:
commit: 1fabc9d
fix_rounds: 0
---
## Goal
"Play progression" follows `planLap`: chords sound at the progression's tempo, meter and lengths, loop with no gap, and the highlighted chord
follows the sound. Playback has one owner: starting, stopping, leaving the tab and loading a view all work on the same run.

## Context
- `src/lib/transport.ts` (P3-02): `planLap({ chords, bpm, beatsPerBar, countIn })` returns one event per beat (`time`, `beat`, `accent`, a `chord` index
  and the strum's ring in seconds where a strum falls) and the lap duration. Read it for the exact names.
- `src/lib/audio.svelte.ts` (P3-03): a run gets its own output (gain and sampler). `stopSequence` cancels the Transport, fades and discards that output.
  `scheduleStrum(s, now, midis)` has a fixed duration of 1.4 s and a stagger of 0.045 s per string.
- `src/lib/Progression.svelte`: `lap()`, `playProgression()` and `stopProgression()` use `setTimeout`, 1200 ms per chord, with own `playing` and `loop`
  state. `reset()` is called by `App.loadView`; `onDestroy(stopProgression)` stops playback on unmount. `voicings` is the solved chain.
- `src/App.svelte`: `switchTab` and `loadView` call `stopSequence`; `openContent` (the bridges ↗ and "Solo on") does not.
- No control for tempo, meter or lengths exists yet (P3-05). Tests can set them through a link: `hashOf`, `STANDARD` and `openInTab` in
  `e2e/share.spec.ts`; move them to `e2e/fixtures.ts` to share them.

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
- Decision: Stop cancels all pending events and quickly fades (about 40 ms) everything playback has started, then discards that output; the next Play builds
  a new one. Notes and chords the player clicks are not affected.
- Implementation notes: progression strums connect only to the run's own output. Callbacks capture their own output, so a late one cannot play into a new run.
  A run that ends by itself must not fade: its last strum rings for its scheduled length. Today `lap()` ends through `stopProgression()`, so
  separate "finished" from "stopped". A lap boundary in a loop must not fade either.

**D02, highlight without strums** (`docs/factory/phase-3/decisions/D02-highlight-without-strums.md`), as far as it shapes this ticket
- Decision: the highlighted chord moves at each chord's start, whether or not the strum sounds.
- Implementation notes: for each event with a `chord`, update the step through `Tone.getDraw()`; do not put this inside the code that strums. Keep the guards
  for a removed chord and for draw callbacks that run after Stop. The toggle itself comes in P3-06.

**The brief decides**
- Schedule through `Tone.Transport` in `audio.svelte.ts`, not `setTimeout`. Update the visible step through `Tone.getDraw()`.
- A strum rings until the next strum or the end of its chord, capped at 4 s. `scheduleStrum` gets an optional duration; its default stays 1.4 s.
- Changes to chords, tempo or voicing apply from the next lap. ⟳ keeps its meaning: it is read at the end of each lap.
- One Transport and one owner: starting a scale run or a progression stops the other. Leaving the tab, or loading a favorite, stops playback. Play pressed
  before the samples are ready does nothing. (Today a progression then steps silently; that must go.)

Implementation notes:
- Suggested shape: `audio.svelte.ts` gets a function that takes a callback giving the next lap (its plan and the MIDI notes of each chord, read when called), a
  `loop()` getter and an `onStep(chord)` callback. It knows nothing of the component's state.
- Use `audioStatus.sequencing` for the Play/Stop button here too, and set it only once a run has really started.
- Tone 15.1.22: an event added from inside a callback at the *same* tick does not run. When the lap-end callback starts the next lap, trigger the events at time 0
  directly with the callback's `time`. Schedule the rest at absolute transport times (`lapStart + time`), so rounding does not add up.
- Use `scheduleOnce`; `schedule` events stay in the timeline and would pile up in a loop. Do not set `transport.bpm`: `planLap` already gives seconds.
- The Transport rounds to ticks of about 2.6 ms, so compare times in tests with a tolerance (10 ms is fine).
- `Tone.getDraw()` runs on animation frames: it pauses in a background tab and drops callbacks over 0.25 s late. Use it for the step only. Planning laps and
  ending playback must not depend on it.
- Stop must also cancel or ignore pending draw callbacks; otherwise an old one moves the step of a view that was just loaded.
- An empty lap (all chords removed while looping) ends playback; it must not loop with zero length. Play stays disabled without chords, but Stop must
  stay usable while something still plays.
- A stop in `onDestroy` of the old tab must not stop playback started by a new owner. Simplest: `App` stops in `switchTab`, `openContent` and `loadView`,
  and the component has no `onDestroy` stop.

## Acceptance criteria
- [x] AC1 (TICKET-033): no `setTimeout` is left in progression playback.
- [x] AC2 (TICKET-033): with ⟳ on, recorded strum starts are evenly spaced across a lap boundary (within 10 ms). With ⟳ off, playback ends after one
      lap and the button returns to Play.
- [x] AC3 (TICKET-033): a progression without tempo fields plays 2.4 s per chord; `bpm`, `beatsPerBar` and `beats` from the content are used, also for repeated strums.
- [x] AC4 (TICKET-033): the highlighted chord follows the sound: it moves to a chord when that chord is strummed.
- [x] AC5 (TICKET-033, D01): Stop silences pending and ringing strums: during a long chord the level is above zero, and after Stop it is near zero well before the
      chord would have ended. No strum starts and the step does not move after Stop. Play straight after Stop is audible.
- [x] AC6 (TICKET-033): an edit to chords or voicing during a lap is heard from the next lap only. A chord removed during the lap causes no error and no invalid step.
- [x] AC7 (TICKET-033): leaving the tab (tab bar, ↗, "Solo on") and loading a favorite or link stop playback; the loaded view keeps its own step.
- [x] AC8 (TICKET-033): Play pressed before the samples are ready does nothing: the button stays on Play and the step does not move.
- [x] AC9 (TICKET-033): `scheduleStrum` takes an optional duration, the same for each string, with 1.4 s as default. Existing `audio.test.ts` tests are unchanged.
- [x] AC10: `docs/USER_GUIDE.md` (Playback) says that a progression plays in time, that changes are heard from the next lap, and what ⟳ does. The `audio.svelte.ts` row in
      `CONTEXT.md` covers progression playback.
- [x] AC11 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Vitest, `src/lib/audio.test.ts`: a new test for AC9.
- Playwright, `e2e/playback.spec.ts`, after `loadAudio`, three tests at most:
  - AC2, AC3, AC4: a link with two chords of 2 beats at 240 BPM (0.5 s each). Group the recorded starts by strum (the strings are 0.045 s apart) and compare the first
    start of each over two laps. Watch `.rail .entry.on` reach the second chord. Then switch ⟳ off and wait for the Play button.
  - AC5: a chord of 8 beats at 60 BPM; use the level reader from P3-03.
  - AC7, AC8: "Solo on" during playback shows "▶ Play scale" and no strum follows; hold back the sample files with `page.route` for AC8.
- AC3 at the default tempo: compare the first two strums, 2.4 s apart, or read the code; the numbers are pinned in `transport.test.ts`.
- AC6: the changed "shortened while it played" test below, plus the check in AC2's test if it stays simple.
- Existing tests to change on purpose, and to name in Notes:
  - `e2e/app.spec.ts` "a refresh brings back a progression that was shortened while it played": it waits up to 10 s for a lap that now takes 9.6 s, and plays without
    `loadAudio`. Load the audio first and use a faster tempo.
  - `e2e/share.spec.ts` "a link opened over a playing progression stops it and clears the region": it plays without `loadAudio`. Load the audio first.
- AC1, AC10: read the diff. AC11: run the gate.

## Files likely touched
- `src/lib/audio.svelte.ts`, `src/lib/audio.test.ts`, `src/lib/Progression.svelte`, `src/App.svelte`
- `e2e/fixtures.ts`, `e2e/playback.spec.ts`, `e2e/app.spec.ts`, `e2e/share.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`

## Out of scope
- Controls for tempo, meter and lengths (P3-05); the click, count-in and *Chords* toggle (P3-06); tempo and loop for scales (P3-07).
- Strumming patterns, bass lines, applying a change within the current lap.
- Ticking task 3.2 in `docs/plan.md`: P3-06 completes it.

## Notes
The default pace changes from 1.2 s to 2.4 s per chord. The brief asks for this.
- Decided: a stopped run's pending highlight callbacks are ignored (they check that their output is still the current one), not cancelled in Tone's Draw, because this also covers a new run.
- Decided: `App` alone stops playback (`switchTab`, `openContent`, `loadView`); `Progression.reset()` now only clears the region.
- Changed on purpose, `e2e/app.spec.ts` "a refresh brings back a progression that was shortened while it played": loads the audio first, plays a link at 240 BPM (a default lap now takes 9.6 s), and also checks that the edit is heard from the next lap only.
- Changed on purpose, `e2e/share.spec.ts` "a link opened over a playing progression stops it and clears the region": loads the audio first, since Play now does nothing without samples. `hashOf`, `STANDARD` and `openInTab` moved to `e2e/fixtures.ts`.
- AC3's default tempo (2.4 s per chord) is read in the code (`DEFAULT_BPM` passed to `planLap`) and pinned in `transport.test.ts`; the browser tests use set tempos.
- Manual check still open (brief): by ear, looping has no audible gap, and chords and highlight feel together.

AC to test mapping (tester, round 1):
- AC1: read in the diff; progression playback has no `setTimeout` (the one in `audio.svelte.ts` disposes a cut output).
- AC2: `playback.spec.ts` "a progression loops in time without a gap, and the highlight follows it".
- AC3: the same test (`bpm`, `beatsPerBar`, `beats`, repeated strum); default 2.4 s in `share.spec.ts` "a link opened over a playing progression ..." (added check).
- AC4: `playback.spec.ts` "... the highlight follows it".
- AC5: `playback.spec.ts` "Stop silences a progression ..."; added: a highlight already due when Stop is pressed does not move.
- AC6: `app.spec.ts` "... shortened while it played" (added: valid highlight during the removed fourth chord); added to the loop test: a voicing edit is heard from the next lap, and removing every chord ends a loop.
- AC7: `playback.spec.ts` "... \"Solo on\" stops it"; `share.spec.ts` link test; tab bar, ↗ and favorite share `stopSequence` in `switchTab`, `openContent`, `loadView`.
- AC8: `playback.spec.ts` "a progression needs loaded samples to start ...".
- AC9: `audio.test.ts` "a strum takes a duration, the same for every string".
- AC10: read in the diff (`USER_GUIDE.md` Playback, `CONTEXT.md` row).
- AC11: gate passed (check, 364 unit, 41 browser); playback tests 70/70 with `--repeat-each=10`.
