---
id: P3-03
title: Give playback its own output, so Stop cuts what it started
status: done
plan_tasks: [3.2]
decisions: [D01]
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: 65688df
fix_rounds: 0
---
## Goal
Stop silences a scale or arpeggio run at once, with a short fade, instead of letting its last note ring. Notes and chords the player
clicks ring on. The next tickets play progressions and the click through the same output.

## Context
- `src/lib/audio.svelte.ts` loads one `Tone.Sampler` to the destination in `ensureLoaded`. `playNote` and `strum` use it directly; `playSequence`
  schedules a run on `Tone.getTransport()`. `stopSequence` cancels the pending notes, but the sounding one rings on.
- `src/App.svelte` calls `stopSequence` from the Play/Stop button, `switchTab` and `loadView`. `audioStatus.sequencing` drives the button.
- `src/lib/Progression.svelte` still plays with `setTimeout` and `strum`; P3-04 moves it. Its behaviour does not change here.
- `e2e/fixtures.ts` records the start of each `AudioBufferSourceNode`; `played()` returns them. A start alone cannot prove that a sound was cut.
- Tone.js is a dynamic import, outside the initial bundle. Notes asked for before the samples are ready are dropped.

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
- Decision: Stop cancels all pending events and quickly fades (about 40 ms) everything playback has started: scale runs, progression strums and
  the click. Playback gets its own output (a gain with its own sampler, built from the already loaded buffers). Stop fades that output and
  discards it; the next Play builds a new one. Notes and chords the player clicks use the existing sampler and are not affected.
- This ticket does it for scale and arpeggio runs. P3-04 adds the strums and P3-06 the click.

Implementation notes (names are suggestions, the behaviour is binding):
- Load the buffers once in `ensureLoaded`: `new Tone.ToneAudioBuffers({ urls: SAMPLES, baseUrl: BASE_URL })`, then `Tone.loaded()`. Build both
  samplers with `urls: { D2: buffers.get('D2'), ... }`. No second download. Do not dispose the shared buffers; disposing a sampler clears only
  its own wrappers. This was read in Tone's source (15.1.22), not run, so check it early.
- `playNote` and `strum` keep the sampler that goes to the destination. A run gets its own `{ gain, sampler }`, made when it starts.
- Stop: `transport.cancel()`, `transport.stop()`, forget the output, then `old.gain.gain.rampTo(0, 0.04, Tone.immediate())` (not `now()`, which
  adds the lookahead). Dispose the old gain and sampler about 0.5 s later. Never ramp it back up: old sources are still alive and would return.
- Stop before the audio has loaded does nothing.
- Scheduled callbacks capture their own output, so a late one cannot play into a new run.
- Fade on Stop, tab change, view load, and when a new run replaces the old one. A run that ends by itself must not fade: its last note
  rings for its scheduled length.
- The `Sampler` type, `scheduleNote`, `scheduleStrum` and `scheduleSequence` stay as they are.
- `releaseAll` cannot cut these notes: `triggerAttackRelease` forgets its sources at once.
- Recorder: in the init script, patch `AudioNode.prototype.connect` so that whatever connects to the real `AudioDestinationNode` also feeds an
  `AnalyserNode`, and expose the level (peak or RMS). First check that it reads above zero under Tone's wrapped context. `played()` keeps
  counting samples only: existing tests rely on exact counts.

## Acceptance criteria
- [x] AC1 (D01): after Stop during a scale run, the sound level falls to near zero within about 0.25 s, and no new note starts.
- [x] AC2 (D01): changing the tab or loading a favorite during a run cuts it in the same way.
- [x] AC3 (D01): Play straight after Stop is audible, throws nothing, and does not bring back the old notes.
- [x] AC4 (D01): a note the player clicked still sounds after Stop and after a tab change.
- [x] AC5 (D01): a run that ends by itself does not fade; its last note rings out.
- [x] AC6 (TICKET-033): the `audio.test.ts` timings are unchanged. Each sample file is still downloaded only once, and Tone.js is still loaded lazily.
- [x] AC7: `docs/USER_GUIDE.md` (Playback) and the audio row in `CONTEXT.md` say that Stop cuts what playback started, while notes and chords you
      click ring on. The row names the file `audio.svelte.ts`, here and in the `README.md` table (both now say `audio.ts`).
- [x] AC8 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Playwright, `e2e/playback.spec.ts` (new), after `loadAudio`, two tests at most:
  - AC1, AC3: start a run, wait for a level above zero, Stop, poll for a level near zero, then Play again and poll for sound. A scale note rings
    only about 0.5 s, so take the time from Stop to silence inside the page, on the audio clock, with Stop pressed just after a note started.
  - AC2, AC4: click a note and see that it still sounds after a tab change, which stops playback. The cut itself is the same
    `stopSequence` call as in AC1; prove the calls by reading `App.svelte`, or with a check in the test.
- AC5: review of the code path that ends a run (no ramp, no dispose while the note rings).
- AC6: the unchanged `src/lib/audio.test.ts`; count the sample requests in the browser test.
- AC7: read the diff. AC8: run the gate.

## Files likely touched
- `src/lib/audio.svelte.ts`
- `e2e/fixtures.ts`, `e2e/playback.spec.ts` (new)
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`

## Out of scope
- Progression playback, the click, tempo, looping.
- A volume control, or cutting notes the player clicked.
- Ticking task 3.2 in `docs/plan.md`: P3-06 completes it.

## Notes
- Decided: a run that ends by itself keeps its output until the next run, Stop, tab change or view load, because that needs no extra timer and leaves the last note alone (AC5). Those actions do cut a last note that is still ringing.
- Decided: the browser test measures how long sound goes on after a press inside the page, for Stop, a tab change and a favorite. With the cut disabled it fails (about 0.55 s against 0.08 s with it; limit 0.25 s).
- No existing test was changed. AC5 has no automated test: the end-of-run callback in `playSequence` only clears `sequencing`.

AC to test mapping (tester, round 1; `e2e/playback.spec.ts`, "first" and "second" are its two tests):
- AC1: first test, Stop pass of the loop (sound ends under 0.25 s, no new sample).
- AC2: first test, tab change and favorite passes of the loop. Bridges (`openContent`) are reachable only from the Progression tab, where no run can be on.
- AC3: first test, second Play after Stop is audible, no page error (fixture), and the finished run has no extra starts (ADDED).
- AC4: second test (clicked note rings on after Stop and after a tab change). Chord strums use the same sampler (read in `audio.svelte.ts`).
- AC5: first test, `runOut`: a run left to end by itself keeps sounding over 0.4 s after its last note starts (ADDED; replaces "AC5 has no automated test" above).
- AC6: unchanged `src/lib/audio.test.ts`; first test (8 distinct sample requests, the library's script loads after the first gesture).
- AC7: read the diff of `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`.
- AC8: gate passes (363 unit, 38 browser); `playback.spec.ts` passed 10 of 10 with `--repeat-each=5`.
