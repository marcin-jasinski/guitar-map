/**
 * When things sound in one lap of a progression (TICKET-033). Pure timing rules,
 * with no audio: `planLap` gives the beats and strums, the caller plays them, and
 * `commitBpm` keeps a typed tempo valid.
 */
import { DEFAULT_BEATS, MAX_BPM, MIN_BPM, type BeatsPerBar, type Chord } from './progression';

/**
 * The tempo a typed text stands for: whole and within the limits, or `last` when the
 * text is no number. A stored view with any other tempo would be refused on refresh.
 */
export function commitBpm(text: string, last: number): number {
  const typed = parseFloat(text);
  return Number.isNaN(typed) ? last : Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(typed)));
}

/** The longest a strum rings, in seconds. */
const MAX_RING = 4;

export type LapEvent = {
  /** Seconds from the start of the lap, count-in included. */
  time: number;
  /** Counts from 1 at the first chord; a count-in beat is below 1. */
  beat: number;
  /** Beat 1 of a bar. */
  accent: boolean;
  /** Index of the chord strummed on this beat; absent when no strum falls here. */
  chord?: number;
  /** Seconds the strum rings; present exactly when `chord` is. */
  ring?: number;
};
/** `duration` is in seconds; it is 0 when there are no chords, so such a lap must not be looped. */
export type Lap = { events: LapEvent[]; duration: number };

/**
 * One event per beat, in time order. Bars are counted from the start of the lap,
 * but strums from the start of their chord: one there, then one every
 * `beatsPerBar` beats while it lasts (TICKET-033).
 */
export function planLap({ chords, bpm, beatsPerBar, countIn }: {
  chords: Pick<Chord, 'beats'>[];
  bpm: number;
  beatsPerBar: BeatsPerBar;
  countIn: boolean;
}): Lap {
  if (!chords.length) return { events: [], duration: 0 };
  // Always from a beat count, never by adding times up, so rounding cannot grow.
  const seconds = (beats: number) => (beats * 60) / bpm;
  const lead = countIn ? beatsPerBar : 0;
  const events: LapEvent[] = [];
  const add = (strum?: Required<Pick<LapEvent, 'chord' | 'ring'>>) => {
    const n = events.length;
    events.push({ time: seconds(n), beat: n - lead + 1, accent: n % beatsPerBar === 0, ...strum });
  };

  for (let i = 0; i < lead; i++) add();
  chords.forEach(({ beats = DEFAULT_BEATS }, chord) => {
    for (let i = 0; i < beats; i++) {
      if (i % beatsPerBar) add();
      else add({ chord, ring: Math.min(seconds(Math.min(beatsPerBar, beats - i)), MAX_RING) });
    }
  });
  return { events, duration: seconds(events.length) };
}
