/**
 * Guitar and bass tone via Tone.js `Tone.Sampler` (TICKET-028, TICKET-043): a handful of recorded
 * notes pitch-shifted across the whole range, so notes sound like the instrument, not a synth.
 *
 * The library and the samples are **dynamically imported on first sound**, so neither
 * lands in the initial bundle; each instrument's samples wait until it is first used.
 * The exports stay synchronous-looking and fire-and-forget — the load is awaited *inside*, off a module-level promise — so no
 * call site changes. Notes triggered before the sampler is ready are **dropped, not
 * queued**: a scale that plays half a second late is worse than one that needs a
 * second click.
 */
import { freq, type Instrument } from './theory';
import type { Lap } from './transport';

// One recorded note every few semitones; the Sampler pitch-shifts to fill the gaps —
// a few samples per few octaves, not one per fret.
const SAMPLES: Record<Instrument, { baseUrl: string; urls: Record<string, string> }> = {
  guitar: {
    baseUrl: `${import.meta.env.BASE_URL}samples/guitar-acoustic/`,
    urls: {
      D2: 'D2.mp3',
      G2: 'G2.mp3',
      C3: 'C3.mp3',
      F3: 'F3.mp3',
      A3: 'A3.mp3',
      D4: 'D4.mp3',
      G4: 'G4.mp3',
      D5: 'D5.mp3',
    },
  },
  bass: {
    baseUrl: `${import.meta.env.BASE_URL}samples/bass-electric/`,
    // G3 is the long file, because it serves every higher note.
    urls: { 'C#1': 'Cs1.mp3', G1: 'G1.mp3', 'C#2': 'Cs2.mp3', G2: 'G2.mp3', 'C#3': 'Cs3.mp3', G3: 'G3.mp3' },
  },
};

// Timings tuned by ear in the Web Audio version — carried over unchanged, not
// re-derived (§5): the strum staggers low→high, the sequence steps and rings.
const NOTE_DUR = 1.4;
const STRUM_STAGGER = 0.045;
const SEQUENCE_RING = 1.6;

/** The slice of `Tone.Sampler` this module uses. `hz` is a frequency, not a note
 *  name — `Tone.Sampler.triggerAttackRelease` accepts either, and we hand it Hz. */
export type Sampler = { triggerAttackRelease(hz: number, dur: number, time: number): void };

// ---- pure scheduling (testable against a stubbed sampler) ----------------------
// `freq(midi)` (Hz) is passed straight through, so the true per-tuning MIDI number
// is honoured exactly — `Tone.Frequency(midi,'midi')` would give the same value.

export const scheduleNote = (s: Sampler, now: number, midi: number) =>
  s.triggerAttackRelease(freq(midi), NOTE_DUR, now);

export const scheduleStrum = (s: Sampler, now: number, midis: number[], dur = NOTE_DUR) =>
  midis.forEach((m, i) => s.triggerAttackRelease(freq(m), dur, now + i * STRUM_STAGGER));

export const scheduleSequence = (s: Sampler, now: number, midis: number[], gap: number) =>
  midis.forEach((m, i) => s.triggerAttackRelease(freq(m), gap * SEQUENCE_RING, now + i * gap));

// ---- lazy load & the fire-and-forget surface -----------------------------------

/** The slice of `Tone.Transport` used to make a run stoppable midway. */
type Transport = {
  schedule(cb: (time: number) => void, time: number): number;
  scheduleOnce(cb: (time: number) => void, time: number): number;
  cancel(): void;
  start(): void;
  stop(): void;
};

/** The slice of `Tone.Draw` used: runs `cb` on the animation frame nearest to `time`. */
type Draw = { schedule(cb: () => void, time: number): unknown };

/** Where a run plays (TICKET-033). `cut` fades it out for good: notes already handed to
 *  Web Audio cannot be taken back, so an output is discarded, never faded back in.
 *  `sampler` gives nothing until the samples of that instrument are ready. */
type Output = { sampler(i: Instrument): Sampler | undefined; click(time: number, accent: boolean): void; cut(): void };

const CUT_FADE = 0.04;
/** Well after the fade, so nothing is disconnected while it can still be heard. */
const DISPOSE_AFTER_MS = 500;

/** The metronome click: a short sine blip, higher on beat 1 of a bar so the accent is a pitch,
 *  not only a volume. In all well under the 0.25 s of a beat at 240 BPM. */
const CLICK_HZ = 1000;
const ACCENT_HZ = 1500;
const CLICK_LEVEL = 0.3;
const CLICK_ATTACK = 0.001;
const CLICK_HOLD = 0.01;
const CLICK_DECAY = 0.04;

/** What the tuning asks for now; see `setInstrument`. */
let instrument: Instrument = 'guitar';
/** Notes and chords the player clicks: Stop leaves them ringing, and so does another instrument.
 *  An instrument is here once its samples are ready. */
const samplers: Partial<Record<Instrument, Sampler>> = {};
/** Downloads an instrument's samples, once. Set when the library has started. */
let loadSamples: ((i: Instrument) => void) | undefined;
let newOutput: (() => Output) | undefined;
/** The latest run's output. It outlives a run that ends by itself, whose last note rings out. */
let output: Output | undefined;
let transport: Transport | undefined;
let draw: Draw | undefined;
let now: (() => number) | undefined;
let loadingPromise: Promise<void> | undefined;

/** Reactive flags: *why* the first click made no sound (the current instrument is loading), and whether a run
 *  is still going (so its Play button can offer Stop). */
export const audioStatus = $state({ loading: false, sequencing: false });

/** Lazy, once. Runs inside the first user gesture, so `Tone.start()` is allowed. */
function ensureLoaded(): void {
  if (loadingPromise) return;
  audioStatus.loading = true;
  loadingPromise = (async () => {
    const Tone = await import('tone');
    await Tone.start(); // the audio context may only start on a user gesture
    // Downloaded once per instrument, then shared by every sampler of it.
    const buffers: Partial<Record<Instrument, InstanceType<typeof Tone.ToneAudioBuffers>>> = {};
    const newSampler = (i: Instrument) =>
      new Tone.Sampler({ urls: Object.fromEntries(Object.keys(SAMPLES[i].urls).map((n) => [n, buffers[i]!.get(n)])) });
    loadSamples = (i) => {
      // Its own `onload`, not `Tone.loaded()`: that waits for the other instrument too.
      buffers[i] ??= new Tone.ToneAudioBuffers({
        ...SAMPLES[i],
        onload() {
          samplers[i] = newSampler(i).toDestination();
          if (i === instrument) audioStatus.loading = false;
        },
      });
    };
    newOutput = () => {
      const gain = new Tone.Gain().toDestination();
      const made: Partial<Record<Instrument, InstanceType<typeof Tone.Sampler>>> = {};
      const clicks = new Tone.Gain(CLICK_LEVEL).connect(gain);
      return {
        sampler: (i) => samplers[i] && (made[i] ??= newSampler(i).connect(gain)),
        click(time, accent) {
          const blip = new Tone.ToneOscillatorNode({
            frequency: accent ? ACCENT_HZ : CLICK_HZ,
            fadeIn: CLICK_ATTACK,
            fadeOut: CLICK_DECAY,
            onended: () => {}, // Tone disposes a finished source only when it has a handler
          }).connect(clicks);
          blip.start(time).stop(time + CLICK_HOLD);
        },
        cut() {
          gain.gain.rampTo(0, CUT_FADE, Tone.immediate()); // now() would add the lookahead
          setTimeout(() => {
            for (const s of Object.values(made)) s.dispose();
            clicks.dispose();
            gain.dispose();
          }, DISPOSE_AFTER_MS);
        },
      };
    };
    now = () => Tone.now();
    transport = Tone.getTransport();
    draw = Tone.getDraw();
    loadSamples(instrument);
  })();
}

/** Start loading on the first gesture of any kind, so the first Play has a sampler. */
export const preloadAudio = ensureLoaded;

/**
 * Tells which instrument the tuning asks for (TICKET-043). Clicked notes change at once, a run from
 * its next lap. Before the first gesture nothing is loaded: a link can change the tuning without one.
 */
export function setInstrument(next: Instrument): void {
  instrument = next;
  audioStatus.loading = !!loadingPromise && !samplers[next];
  loadSamples?.(next);
}

/** Kick the load, then run `fn` only if the current instrument is ready — else drop the note. */
function withSampler(fn: (s: Sampler, now: number) => void): void {
  ensureLoaded();
  const sampler = samplers[instrument];
  if (sampler && now) fn(sampler, now());
}

/** What one lap of a run plays through: the instrument of the moment, kept for the whole lap. Asked
 *  at each note, so notes are dropped until the samples are ready and then join in, in time. */
function lapVoice(run: Output): Sampler {
  const i = instrument;
  return { triggerAttackRelease: (hz, dur, time) => run.sampler(i)?.triggerAttackRelease(hz, dur, time) };
}

export const playNote = (midi: number) => withSampler((s, t) => scheduleNote(s, t, midi));

/** Chords: a quick low→high strum. */
export const strum = (midis: number[]) => withSampler((s, t) => scheduleStrum(s, t, midis));

/** Cancel the current run's pending notes and cut the ones it already started.
 *  Sampler.releaseAll can't do this: triggerAttackRelease forgets its sources the
 *  moment it schedules them. */
export function stopSequence(): void {
  transport?.cancel();
  transport?.stop();
  output?.cut();
  output = undefined;
  audioStatus.sequencing = false;
}

/** One lap of a scale or arpeggio: its notes, `gap` seconds apart. `closes` says that the last
 *  note only returns to the first, as in a run up and back down. */
export type Run = { midis: number[]; gap: number; closes: boolean };

/**
 * Scales and arpeggios, note by note. Notes go through the Transport rather than
 * straight onto the audio clock, so `stopSequence` can still cancel the ones not
 * yet sounded; a new run replaces any old one instead of playing over it.
 *
 * `lap` is called as each lap begins, so a change is heard from the next lap, and `loop` as
 * each lap ends (TICKET-033).
 */
export const playSequence = (lap: () => Run, loop: () => boolean) =>
  withSampler(() => {
    const tr = transport!;
    stopSequence();
    const first = lap();
    if (!first.midis.length) return;
    const run = (output = newOutput!());
    /** `start` is on the Transport's clock, `now` is the same moment on the audio clock. */
    const playLap = ({ midis, gap, closes }: Run, start: number, now: number) => {
      const s = lapVoice(run);
      // The next lap's first note takes the closing note's place. A lone note closes nothing:
      // without it the lap would have no length.
      const shared = closes && midis.length > 1;
      const notes = shared ? midis.slice(0, -1) : midis;
      const deferred: Sampler = {
        triggerAttackRelease(hz, dur, t) {
          // The Transport skips an event added at the very tick it is playing.
          if (t === 0) s.triggerAttackRelease(hz, dur, now);
          else tr.scheduleOnce((time) => s.triggerAttackRelease(hz, dur, time), start + t);
        },
      };
      scheduleSequence(deferred, 0, notes, gap);
      const end = start + notes.length * gap;
      tr.scheduleOnce((at) => {
        const next = loop() ? lap() : undefined;
        if (next?.midis.length) {
          playLap(next, end, at);
        } else if (shared) {
          scheduleSequence(s, at, midis.slice(-1), gap);
          tr.scheduleOnce(() => (audioStatus.sequencing = false), end + gap);
        } else {
          audioStatus.sequencing = false;
        }
      }, end);
    };
    tr.scheduleOnce((at) => playLap(first, 0, at), 0);
    audioStatus.sequencing = true;
    tr.start();
  });

/** A lap to play: its plan, and the pitches of each chord the plan names. */
export type PlannedLap = Lap & { midis: number[][] };

/** What can be switched while a progression plays: repeat it, click on each beat, strum its chords. */
export type Toggles = { loop: boolean; click: boolean; chords: boolean };

/**
 * Progressions, lap by lap (TICKET-033). `nextLap` is called as each lap begins, so an edit is
 * heard from the next lap. `toggles` is read afresh: `loop` as each lap ends, the others on every
 * beat. A count-in always clicks. `onStep` gets the index of the chord at each of its strums, in
 * time with the sound, also when `chords` is off and the strum is silent.
 */
export const playProgression = (nextLap: () => PlannedLap, toggles: () => Toggles, onStep: (chord: number) => void) =>
  withSampler(() => {
    const tr = transport!;
    stopSequence();
    const run = (output = newOutput!());
    /** `start` is on the Transport's clock, `now` is the same moment on the audio clock. */
    const playLap = (start: number, now: number) => {
      const { events, duration, midis } = nextLap();
      // An empty lap has no length, so looping it would never end.
      if (!duration) {
        audioStatus.sequencing = false;
        return;
      }
      const s = lapVoice(run);
      for (const { time, beat, accent, chord, ring } of events) {
        const play = (at: number) => {
          const { click, chords } = toggles();
          if (click || beat < 1) run.click(at, accent);
          if (chord === undefined) return;
          if (chords) scheduleStrum(s, at, midis[chord], ring);
          // After Stop the frame may still come, and the step is no longer this run's to move.
          draw!.schedule(() => output === run && onStep(chord), at);
        };
        // The Transport skips an event added at the very tick it is playing.
        if (time === 0) play(now);
        else tr.scheduleOnce(play, start + time);
      }
      const end = start + duration;
      tr.scheduleOnce((at) => {
        if (toggles().loop) playLap(end, at);
        else audioStatus.sequencing = false;
      }, end);
    };
    tr.scheduleOnce((at) => playLap(0, at), 0);
    audioStatus.sequencing = true;
    tr.start();
  });
