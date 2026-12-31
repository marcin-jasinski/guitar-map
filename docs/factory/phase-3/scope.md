# Phase 3 — Tempo and metronome: scope

## Goal
A progression plays in time at a chosen tempo, meter and chord length, with an optional click and count-in.

## In scope
- 3.1 `Chord.beats`, `bpm`, `beatsPerBar`, their validation, and the pure `planLap`
- 3.2 Progressions and the click through `Tone.Transport`
- 3.3 Tempo, meter, click, count-in, chords and beats controls on the Progression tab
- 3.4 BPM and loop for scale and arpeggio playback

All from `wayfinder/tickets/033-tempo-metronome.md`.

## Out of scope
Drums, bass lines, strumming patterns, swing, tap tempo, chords starting off the beat (brief).
Also: tempo in favorite names, new presets or tempo in presets, a volume control.

## Existing state
Nothing of the feature exists: no `src/lib/transport.ts`, no `bpm`, `beatsPerBar` or `beats` anywhere.
- `src/lib/Progression.svelte`: `lap()`, `playProgression()`, `stopProgression()` use `setTimeout`, 1200 ms
  per chord; own `playing` and `loop` state; `reset()` is called by `App.loadView`; `onDestroy` stops playback.
- `src/lib/audio.svelte.ts`: `playSequence`/`stopSequence` already use the Transport for scale runs;
  `audioStatus.sequencing` drives the Play/Stop button. `scheduleStrum` has no duration argument.
- `src/App.svelte`: `play()` and the `playRow` snippet serve both Scale and Arpeggio; `upDown` is one
  session-only state for both. `switchTab` and `loadView` call `stopSequence`; `openContent` does not.
- `src/lib/store.svelte.ts`: `parseContent` and `parseChordEntry` copy known fields only, so new fields are
  dropped until added there. Session, favorites import, links and backups all go through `parseSnapshot`.
- `e2e/fixtures.ts` records only `AudioBufferSourceNode` starts, not oscillators.

## Plan and brief against the code
- "Play pressed before the samples are ready does nothing, as today" is true for scales only. Today a
  progression starts stepping silently. The new code must do nothing, as the brief says.
- The default pace changes from 1.2 s to 2.4 s per chord (100 BPM × 4 beats). This is what the brief asks.
- The plan says "Stop silences everything", the brief "pending clicks and strums": Q01.

## Traps found in the code
Data
- `edit()` in `Progression.svelte` clears the chord's pin. A change of `beats` must keep it (Q10).
- One invalid field makes `parseSnapshot` return `null`, so the whole session is lost on refresh. A half-typed
  BPM (`1`, empty, `99.5`) must never reach `content`: commit on change, rounded and clamped to 40–240, and
  put the last valid value back when the field is empty.
- Leave absent fields absent in `parseSnapshot`; do not fill in defaults, or old favorites stop matching
  their own backups (`viewKey` in `backup.ts`).

Transport (Tone 15.1.22, read in `node_modules`)
- An event added from inside a callback at the *same* tick is not run: Tone iterates over a copy. If the
  lap-end callback plans the next lap, its time-0 events must be triggered directly or scheduled some other way.
- Keep laps at absolute transport times, so rounding does not add up. Do not set `transport.bpm`: it would
  change the tempo at once, not from the next lap, and `planLap` already returns seconds.
- `schedule` events stay in the timeline after they run; `scheduleOnce` does not leak while looping.
- `Tone.getDraw()` runs on animation frames: it pauses in a background tab and drops callbacks over
  0.25 s late. Use it for the visible step only; planning laps and ending playback must not depend on it.
- Stop must also cancel or ignore pending draw callbacks. Otherwise an old one moves the step of a favorite
  or link that has just been loaded. Keep the guard for a chord removed since the lap was planned.
- A lap of zero length (no chords, or no notes in a scale selection) must stop, not loop forever.
- Tone callbacks run about 0.1 s ahead, and a strum is staggered by up to 0.32 s on 8 strings: "no sound
  after Stop" has to consider notes already handed to Web Audio.
- `Sampler.releaseAll` cannot cut notes from `triggerAttackRelease` (see the comment on `stopSequence`).
- `Tone.Synth` reuses a running oscillator when clicks overlap, so no new start is recorded, and it throws
  if a start is not later than the previous one (Stop, then Play at once). Keep the click well under 0.25 s
  (one beat at 240 BPM), or make a new source per click.
- Tab changes: a stop in `onDestroy` of the old tab must not stop playback started by a new owner.

Tests to change on purpose (name them in the ticket notes)
- `e2e/app.spec.ts` "shortened while it played": waits up to 10 s for a four-chord lap that now takes 9.6 s,
  and plays without `loadAudio`. Use a faster tempo or shorter chords, and load the audio first.
- `e2e/share.spec.ts` "a link opened over a playing progression": plays without `loadAudio`.
- Keep `played()` counting samples only: existing tests rely on exact counts. Record clicks separately.

## Smallest options taken (local, cheap to change)
- Count-in always clicks, also when *Click* is off; a silent count-in would have no use.
- One shared BPM and one loop toggle for Scale and Arpeggio, like `upDown`.
- *Click*, *Count-in*, *Chords* live in `Progression.svelte` like `layers` and `loop`.
- Each string of a strum gets the same duration; the click's sound, and the wording of the length in the
  rail (as text, not colour alone), are the implementer's choice.
- Play stays disabled for a progression with no chords.

## Constraints that apply
| Rule | Source |
|---|---|
| The brief is settled and wins over older specs (`progressions-spec.md` §1 "No duration" and its "fog" item on tempo are superseded) | `.claude/factory.md` |
| Copy acceptance criteria into tickets; manual checks go to Notes and `REPORT.md` | `.claude/factory.md` |
| No new runtime dependency, no backend, no new audio file | `.claude/factory.md`, brief |
| `Store.version` stays 1; new stored fields optional; `SCALES`/`CHORDS` keys never renamed | `.claude/factory.md`, brief |
| Nothing told by colour alone; note dots keep text and ARIA labels | `.claude/factory.md` |
| Pure logic in Vitest without a DOM, all timing tests in `transport.test.ts`; browser behaviour in Playwright with `e2e/fixtures.ts`; wait on conditions, no retries, small suite | `.claude/factory.md`, brief |
| Existing `audio.test.ts` timings unchanged; other tests change only for deliberate behaviour, each named | brief |
| Tone.js stays a dynamic import, outside the initial bundle; notes before the samples load are dropped | `CONTEXT.md`, `src/lib/audio.svelte.ts` |
| Use the vocabulary of `CONTEXT.md`; UI, code and docs in English | `.claude/factory.md` |

## Definition of done
- All acceptance criteria of TICKET-033 are met, and the brief is closed with a Resolution
- `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour (also the module table in `README.md`)
- The highlighted chord follows the sound, and Stop silences everything
- With chords off and click on it works as a plain metronome
- By ear, looping has no gap and the click sits with the chords (manual, stays open for the human)
- All quality gates pass: `npm run check && npm test && npm run test:e2e`

## Scenarios and checks
None configured (`simulation` off, `quality_checks` empty). The browser criteria need the e2e recorder
extended to oscillators, and a tempo control so that a test can change tempo during a lap.
