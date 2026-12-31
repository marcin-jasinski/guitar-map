---
id: P6-11
title: Play bass tunings with the bass samples, and close TICKET-043
status: done
plan_tasks: [6.6]
decisions: [D03, D04]
spec: []
worker: implementer
depends_on: [P6-09, P6-10]
size: L
issue:
commit: e39a3b0
fix_rounds: 0
---
## Goal
A bass tuning sounds like a bass. Its samples load when a bass tuning is first used, and a run that is playing takes the new instrument from its next lap. If P6-10 took the fallback, the bass keeps the guitar samples and the docs say so. This ticket closes TICKET-043.

**First read the Notes of `docs/factory/phase-6/tickets/P6-10-bass-samples.md`.** If `public/samples/bass-electric/` has the six MP3s, follow the licensed path, which is most of this ticket. If not, follow "Fallback path" at the end of "Decisions to apply".

## Context
Brief: `wayfinder/tickets/043-bass-support.md`.
- `src/lib/audio.svelte.ts`: `ensureLoaded()` imports Tone.js on the first gesture, starts it, downloads the guitar's 8 samples into one `ToneAudioBuffers` and waits for `Tone.loaded()`. `sampler` plays clicked notes. `newOutput()` makes an `Output` with its own sampler, click and `cut()` for each run. `playLap`, in `playSequence` and in `playProgression`, schedules one lap at a time. `audioStatus = { loading, sequencing }`. `preloadAudio` runs on every pointer and key press.
- `src/lib/theory.ts` (P6-09): `instrumentFor(tuning)` and `type Instrument = 'guitar' | 'bass'`.
- `src/App.svelte`: `setTuning(next)` receives every tuning change of every tab. The loading line reads "Loading guitar sounds…" (about line 384).
- `src/lib/Practice.svelte` plays "Hear the interval" in the same call that sets the tuning.
- `e2e/fixtures.ts`: `loadAudio` waits for `D5.mp3` and "Loading guitar sounds…"; `played()` gives the samples started, `level()` the sound level. `e2e/playback.spec.ts`: the first test expects exactly 8 sample requests; "a progression needs loaded samples to start …" shows how to hold requests.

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
- Add a second `Tone.Sampler` with bass samples. Choose by tuning, not by note.
- `App.svelte` tells the audio module when the instrument changes. `playNote`, `strum` and `playSequence` keep their signatures.
- Load the bass samples only when a bass tuning is first used. Until they are ready notes are dropped, and the existing loading line shows, as with the guitar.

**D04, the sampler map**, base URL `${import.meta.env.BASE_URL}samples/bass-electric/`:
`{ 'C#1': 'Cs1.mp3', G1: 'G1.mp3', 'C#2': 'Cs2.mp3', G2: 'G2.mp3', 'C#3': 'Cs3.mp3', G3: 'G3.mp3' }`. The file names have no `#`, which would break a URL. Put a short comment beside it: G3 is the long file because it serves every higher note.

**D03, a change of instrument during a run** (`docs/factory/phase-6/decisions/D03-…md`)
The run goes on. The lap under way ends on the old instrument, and the next lap takes the new one, fixed for that whole lap, its closing note included. While the new instrument's samples are not ready, the lap's notes are dropped; its timing, the clicks and the progression highlight go on. Readiness is checked at each note or strum, so the sound joins in, in time, as soon as the samples have loaded.
- `export function setInstrument(next: Instrument): void` stores the current instrument. If audio has already been started by a gesture, it also loads that instrument's samples, once. It never calls `Tone.start()` itself.
- Separate starting the library (import, `Tone.start()`, transport, draw, `now`) from loading a sample set. The first gesture loads only the current instrument: a session restored on a bass tuning requests no guitar samples.
- Keep buffers, readiness and the clicked-note sampler per instrument. Take readiness from that set's own `ToneAudioBuffers` `onload`, not from `Tone.loaded()`, which waits for every download. A slow or failed load of one instrument must not silence the other. `audioStatus.loading` describes the current instrument.
- `Output.sampler` becomes `sampler(i: Instrument): Sampler | undefined`: `undefined` until the buffers of `i` are ready; otherwise made on first use, connected to the run's `gain`, and kept. `cut()` disposes every one it made. Never build or trigger a Sampler on buffers that are not loaded: an exception in a Transport callback would end the lap chain while `sequencing` stays true.
- `playLap`, in both players: read the instrument once, as the lap begins. Play through a small voice that calls `run.sampler(inst)?.triggerAttackRelease(...)` at each note. The closing note of an ↑↓ run uses its own lap's voice.
- `playProgression` and the `schedule*` functions keep their signatures too. A click, or Play, while the current instrument is not ready does nothing, as today.
- Do not dispose a clicked-note sampler on a switch: clicked notes ring on.
- `App.svelte`: call `setInstrument(instrumentFor(next))` in `setTuning`, not in an `$effect`, which would run too late for Practice, and once for the initial tuning. Practice and Progression already go through `setTuning` and need nothing more.

**Scope, local choices**
- The loading line reads "Loading bass sounds…" for the bass. The guitar text stays, since tests wait for it.
- With a bass tuning only the bass samples load; the guitar's follow when a guitar tuning is chosen.
- A link can bring a bass tuning without a gesture: nothing may start or load then. The app is also rendered in Node (`src/App.test.ts`), where the initial `setInstrument` must be harmless.

**Fallback path** (only if P6-10 committed no samples)
- No second sampler and no `setInstrument`. The bass keeps the guitar samples, `instrumentFor` stays with its tests, and D03 has nothing to apply to.
- `docs/USER_GUIDE.md` says that the bass sounds through guitar samples. The Resolution of TICKET-043 says so in its first lines, with the reason.
- AC1, AC7 (without the bass sound), AC8 and AC9 apply; mark the others "n/a (fallback)".

## Acceptance criteria
- [x] AC1 (TICKET-043, in the browser): no bass sample is requested while only guitar tunings are used.
- [x] AC2 (TICKET-043, in the browser): the first bass tuning requests each of the six bass samples once; switching to guitar and back requests nothing again. A refresh on a bass tuning requests, after the first gesture, the bass samples and no guitar sample.
- [x] AC3 (TICKET-043): with a bass tuning a clicked note, a strum and a run play the bass samples at the right pitch. Until they are ready notes are dropped and "Loading bass sounds…" shows.
- [x] AC4 (D03, in the browser): with the bass requests held, a looping progression switched to a bass tuning finishes its lap with sound. In the next lap no sample starts, the highlight still moves, Stop is still offered and there is no page error. After the release strums return, on the grid.
- [x] AC5 (D03, in the browser): with both sets loaded, a looping scale changes instrument at the lap boundary, and Stop silences it.
- [x] AC6 (D03, in the browser): switching back to guitar while the bass requests are held, the guitar sounds from the next lap.
- [x] AC7 (brief, "Done when"): `docs/USER_GUIDE.md` says how basses sound and, under Playback, that a switch between guitar and bass is heard from the next lap, which is silent until the new sounds have loaded. `CONTEXT.md` (tech stack, the `audio.svelte.ts` row) and `README.md` match.
- [x] AC8 (brief, "Done when"): every criterion of TICKET-043 is met. `wayfinder/tickets/043-bass-support.md` has its proven boxes ticked but not its manual check, ends with `## Resolution` (what changed, decisions taken, manual checks still open: see Notes) and has `status: closed`. Task 6.6 is ticked in `docs/plan.md`.
- [x] AC9: existing tests pass unmodified, `src/lib/audio.test.ts` included; `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC6: Playwright, `e2e/playback.spec.ts`, at most three new tests: one for requests, loading line and pitch (AC1–AC3), one with held bass requests (AC4 and AC6), one for the lap boundary (AC5).
- Tell the instruments apart by the buffer or the playback rate of a started sample: extend `played()` in the fixtures with an optional field, such as the buffer's duration, without changing its callers. A bass sample lasts about 6 s or 10.3 s.
- For pitch: open E1 of `Bass — standard` is 3 semitones above C♯1 and 3 below G1; Tone.js takes the sample above first when both are equally near, so check the pitch and not one rate. Open G2 plays its own sample at rate 1.
- Wait on requests, the highlight and `strums()`, never on time.
- AC7, AC8: read the diff.

## Files likely touched
- `src/lib/audio.svelte.ts`, `src/App.svelte`, `e2e/playback.spec.ts`, `e2e/fixtures.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md` (only the box of task 6.6), `wayfinder/tickets/043-bass-support.md`

## Out of scope
- Choosing timbres by hand, slap or fretless sounds (TICKET-043). Queuing notes until the samples are ready.
- Loading both sets up front, stopping or restarting a run on a switch, playing the old sound until the new one is ready: D03 rejected these.
- Offline use (Phase 7). In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.

## Notes
**Manual checks, for `REPORT.md` and the Resolution** (not acceptance criteria; never tick them, fail or park the ticket for them)
- The licence was checked at the source and ships with the samples, or the fallback is documented (TICKET-043).
- Listen to one note from each bass file, and to a slow 4 s chord high on the top strings of the 6-string bass (D04).

Risks named in the decisions: the first switch to an instrument can leave part of a loop silent, and if its samples fail to load the loop stays silent until Stop or a switch back (D03). On a custom bass with a string above C3 the highest notes stop before 4 s, silently (D04).

- Decided: the loading line takes its word from `instrumentFor(tuning)` in `App.svelte`, because the tuning already says it and `audioStatus` needs no new field.
- Decided: the browser test finds the pitch of a sample by autocorrelation of its recording (`pitches()` in the fixtures), because rates alone cannot tell one 6 s file from another.
- Decided: failed samples are not requested again until a refresh, because D03 loads each set once.

**AC → test (tester, round 1; `e2e/playback.spec.ts`)**
- AC1, AC2, AC3: "the bass samples load with the first bass tuning, once, and play at the right pitch" (ADDED by tester: after the restored bass session, the guitar samples follow a guitar tuning and a clicked note plays them).
- AC4, AC6: "a progression goes on in silence while the bass samples load, and the guitar comes back without them" (tightened by tester: the guitar is heard by the start of the next lap).
- AC5: "a scale changes instrument between two laps, its closing note included, and Stop silences it" (ADDED by tester: D03 closing note of an up-and-down run stays on its lap's instrument; test renamed).
- AC7, AC8: read the diff of `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md` and TICKET-043.
- AC9: the gate; the diff of `e2e/` only adds (`played()` gained `seconds`), `src/lib/audio.test.ts` is unchanged.
