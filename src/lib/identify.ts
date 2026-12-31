/**
 * "What chord is this?" — names a set of sounding notes (TICKET-036). Knows only
 * `theory.ts`, so that the store can use it for the names of saved views.
 */
import { CHORDS, CHORD_GROUPS, fretMidi, notePc, type Tuning } from './theory';

/**
 * `bass`: semitones above the root, only when the root is not the lowest note.
 * `omits`: `['5']` when the perfect 5th is missing, otherwise empty.
 */
export type Match = { root: string; type: string; bass?: number; omits: string[] };

const ROOT_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/**
 * TICKET-036's "`CHORDS` order" is the declared picker order, not the key order of the
 * object, which lists `6` and `13` first. The shells duplicate a 7th chord without its 5th.
 */
const TYPES = CHORD_GROUPS.filter(({ label }) => label !== 'Shell').flatMap(({ types }) => types);

const PERFECT_5TH = 7;
const MAX_MATCHES = 6;

const pcOf = (n: number) => ((n % 12) + 12) % 12;

/** The chords whose tones are exactly `pcs`, or all of them but the perfect 5th; types first, then roots. */
function fits(pcs: Set<number>, bassPc: number): Match[] {
  return TYPES.flatMap((type) =>
    ROOT_NAMES.flatMap((root) => {
      const { intervals } = CHORDS[type];
      const rootPc = notePc(root);
      const missing = intervals.filter((iv) => !pcs.has(pcOf(rootPc + iv)));
      const no5th = intervals.length >= 4 && missing.length === 1 && missing[0] === PERFECT_5TH;
      if (missing.length && !no5th) return [];
      if (pcs.size !== intervals.length - missing.length) return [];

      const bass = pcOf(bassPc - rootPc);
      return [{ root, type, ...(bass && { bass }), omits: no5th ? ['5'] : [] }];
    }),
  );
}

/** Exact before no-5th, and in each the root in the bass before an inversion. */
const rank = (m: Match) => (m.omits.length ? 2 : 0) + (m.bass ? 1 : 0);

/** The chord names that fit the notes, best first, at most 6 (TICKET-036). */
export function identifyChord(midis: number[]): Match[] {
  const bassPc = pcOf(Math.min(...midis));
  const pcs = midis.map(pcOf);
  const matches = fits(new Set(pcs), bassPc).sort((a, b) => rank(a) - rank(b));

  // A lowest note that sounds only once may also be foreign to the chord above it.
  const above = pcs.filter((pc) => pc !== bassPc);
  if (above.length === pcs.length - 1) {
    matches.push(...fits(new Set(above), bassPc).filter((m) => !m.omits.length));
  }
  return matches.slice(0, MAX_MATCHES);
}

/**
 * What one fret per string sounds, low string to high, `null` for a muted one. Frets
 * beyond the tuning's strings are skipped.
 */
export const fretMidis = (tuning: Tuning, frets: (number | null)[]): number[] =>
  frets.flatMap((fret, string) =>
    fret === null || string >= tuning.strings.length ? [] : [fretMidi(tuning, string, fret)],
  );

/** The names for one fret per string. Fewer than 3 different notes have no name. */
export function identifyFrets(tuning: Tuning, frets: (number | null)[]): Match[] {
  const midis = fretMidis(tuning, frets);
  return new Set(midis.map(pcOf)).size < 3 ? [] : identifyChord(midis);
}

/** The frets the Identify tab starts from: an open C on 6 strings, whatever their tuning, else all muted (TICKET-036). */
export const defaultFrets = (stringCount: number): (number | null)[] =>
  stringCount === 6 ? [null, 3, 2, 0, 1, 0] : Array(stringCount).fill(null);

/** The frets on a neck that ends at `last`: a string set above it is muted, the others stay (TICKET-041). */
export const fitFrets = (frets: (number | null)[], last: number): (number | null)[] =>
  frets.map((f) => (f !== null && f > last ? null : f));
