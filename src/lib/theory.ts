/**
 * Music theory engine — everything is computed from interval formulas + a tuning
 * definition, so custom tunings need no authoring (spec §1, §2).
 *
 * Note names are unicode-spelled throughout (`E♭`, `F♯`, `B𝄫`); there is no ASCII
 * form and therefore no conversion layer.
 */

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const ACCIDENTAL: Record<string, number> = { '♯': 1, '♭': -1, '𝄪': 2, '𝄫': -2 };
/** Semitones of the major scale, the reference every interval name is measured against. */
const MAJOR_REF = [0, 2, 4, 5, 7, 9, 11];

const mod = (n: number, m: number) => ((n % m) + m) % m;
/** Nearest signed distance, so 11 semitones up reads as 1 down. */
const wrap = (n: number) => mod(n + 6, 12) - 6;

function accidentals(alt: number): string {
  if (alt === 0) return '';
  if (alt === 2) return '𝄪';
  if (alt === -2) return '𝄫';
  return alt > 0 ? '♯'.repeat(alt) : '♭'.repeat(-alt);
}

export function notePc(name: string): number {
  const letter = LETTERS.indexOf(name[0]);
  const alt = [...name].slice(1).reduce((a, c) => a + (ACCIDENTAL[c] ?? 0), 0);
  return mod(LETTER_PC[letter] + alt, 12);
}

/**
 * The whole spelling engine: pick the letter by degree, then let the accidental
 * fall out of the semitone arithmetic. Double accidentals are rendered faithfully
 * — there is no respelling pass (spec §2).
 */
export function spell(root: string, semitones: number, letterStep: number): string {
  const letter = LETTERS[mod(LETTERS.indexOf(root[0]) + letterStep, 7)];
  const target = mod(notePc(root) + semitones, 12);
  return letter + accidentals(wrap(target - LETTER_PC[LETTERS.indexOf(letter)]));
}

export type Role = 'root' | '3rd' | '5th' | '7th' | 'other';
export type Note = {
  pc: number;
  name: string;
  /** Scale-degree number, 1-based off the letter step. */
  degree: string;
  /** Interval name relative to the root: `R`, `♭3`, `5`, `♭7`…, and `♯9` for a chord's tension. */
  interval: string;
  role: Role;
};

const ROLES: Record<number, Role> = { 0: 'root', 2: '3rd', 4: '5th', 6: '7th' };

export function note(root: string, semitones: number, letterStep: number): Note {
  const alt = wrap(semitones - MAJOR_REF[letterStep]);
  return {
    pc: mod(notePc(root) + semitones, 12),
    name: spell(root, semitones, letterStep),
    degree: String(letterStep + 1),
    interval: semitones === 0 && letterStep === 0 ? 'R' : accidentals(alt) + (letterStep + 1),
    role: (semitones === 0 ? 'root' : ROLES[letterStep]) ?? 'other',
  };
}

/**
 * `letterSteps` is what makes spelling key-correct: it pins each interval to a
 * scale degree letter. Pentatonics inherit their parent scale's letters. The blues
 * and diminished scales repeat a letter, as minor blues does for its ♭5 (§2, TICKET-042).
 */
type Formula = { intervals: number[]; letterSteps: number[] };

/** `group`: the scale's heading in the picker (TICKET-042). */
export const SCALES: Record<string, Formula & { group: string }> = {
  'Major (Ionian)': { intervals: [0, 2, 4, 5, 7, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Major modes' },
  'Dorian': { intervals: [0, 2, 3, 5, 7, 9, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Major modes' },
  'Phrygian': { intervals: [0, 1, 3, 5, 7, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Major modes' },
  'Lydian': { intervals: [0, 2, 4, 6, 7, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Major modes' },
  'Mixolydian': { intervals: [0, 2, 4, 5, 7, 9, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Major modes' },
  'Natural minor (Aeolian)': { intervals: [0, 2, 3, 5, 7, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Minor' },
  'Locrian': { intervals: [0, 1, 3, 5, 6, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Major modes' },
  'Harmonic minor': { intervals: [0, 2, 3, 5, 7, 8, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Minor' },
  'Melodic minor (asc.)': { intervals: [0, 2, 3, 5, 7, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Minor' },
  'Minor pentatonic': { intervals: [0, 3, 5, 7, 10], letterSteps: [0, 2, 3, 4, 6], group: 'Pentatonic and blues' },
  'Major pentatonic': { intervals: [0, 2, 4, 7, 9], letterSteps: [0, 1, 2, 4, 5], group: 'Pentatonic and blues' },
  'Minor blues': { intervals: [0, 3, 5, 6, 7, 10], letterSteps: [0, 2, 3, 4, 4, 6], group: 'Pentatonic and blues' },
  'Major blues': { intervals: [0, 2, 3, 4, 7, 9], letterSteps: [0, 1, 2, 2, 4, 5], group: 'Pentatonic and blues' },
  'Phrygian dominant': { intervals: [0, 1, 4, 5, 7, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Dominant and symmetric' },
  'Altered (super Locrian)': { intervals: [0, 1, 3, 4, 6, 8, 10], letterSteps: [0, 1, 2, 3, 4, 5, 6], group: 'Dominant and symmetric' },
  'Whole tone': { intervals: [0, 2, 4, 6, 8, 10], letterSteps: [0, 1, 2, 3, 4, 6], group: 'Dominant and symmetric' },
  'Diminished (whole–half)': { intervals: [0, 2, 3, 5, 6, 8, 9, 11], letterSteps: [0, 1, 2, 3, 4, 5, 5, 6], group: 'Dominant and symmetric' },
  'Diminished (half–whole)': { intervals: [0, 1, 3, 4, 6, 7, 9, 10], letterSteps: [0, 1, 2, 2, 3, 4, 5, 6], group: 'Dominant and symmetric' },
};

/** Entries under their headings, both in the order they are declared. */
const grouped = (entries: [string, { group: string }][]) =>
  [...new Set(entries.map(([, { group }]) => group))].map((label) => ({
    label,
    types: entries.filter(([, { group }]) => group === label).map(([type]) => type),
  }));

/** The scales under their headings, for the picker (TICKET-042). */
export const SCALE_GROUPS = grouped(Object.entries(SCALES));

/**
 * `optional`: the intervals a voicing may leave out, never the root. `group`: the
 * type's heading in the pickers (TICKET-037).
 */
type ChordType = Formula & { suffix: string; group: string; optional?: number[] };

/** In picker order. An array, because an object would list keys such as `6` and `13` first. */
const CHORD_TYPES: [string, ChordType][] = [
  ['major', { intervals: [0, 4, 7], letterSteps: [0, 2, 4], suffix: '', group: 'Triads' }],
  ['minor', { intervals: [0, 3, 7], letterSteps: [0, 2, 4], suffix: 'm', group: 'Triads' }],
  ['dim', { intervals: [0, 3, 6], letterSteps: [0, 2, 4], suffix: '°', group: 'Triads' }],
  ['aug', { intervals: [0, 4, 8], letterSteps: [0, 2, 4], suffix: '+', group: 'Triads' }],
  ['maj7', { intervals: [0, 4, 7, 11], letterSteps: [0, 2, 4, 6], suffix: 'maj7', optional: [7], group: 'Sevenths' }],
  ['min7', { intervals: [0, 3, 7, 10], letterSteps: [0, 2, 4, 6], suffix: 'm7', optional: [7], group: 'Sevenths' }],
  ['dom7', { intervals: [0, 4, 7, 10], letterSteps: [0, 2, 4, 6], suffix: '7', optional: [7], group: 'Sevenths' }],
  ['m7♭5', { intervals: [0, 3, 6, 10], letterSteps: [0, 2, 4, 6], suffix: 'm7♭5', group: 'Sevenths' }],
  ['dim7', { intervals: [0, 3, 6, 9], letterSteps: [0, 2, 4, 6], suffix: '°7', group: 'Sevenths' }],
  ['mMaj7', { intervals: [0, 3, 7, 11], letterSteps: [0, 2, 4, 6], suffix: 'mMaj7', optional: [7], group: 'Sevenths' }],
  ['6', { intervals: [0, 4, 7, 9], letterSteps: [0, 2, 4, 5], suffix: '6', group: 'Sixth / sus / add' }],
  ['m6', { intervals: [0, 3, 7, 9], letterSteps: [0, 2, 4, 5], suffix: 'm6', group: 'Sixth / sus / add' }],
  ['6/9', { intervals: [0, 2, 4, 7, 9], letterSteps: [0, 1, 2, 4, 5], suffix: '6/9', group: 'Sixth / sus / add' }],
  ['sus2', { intervals: [0, 2, 7], letterSteps: [0, 1, 4], suffix: 'sus2', group: 'Sixth / sus / add' }],
  ['sus4', { intervals: [0, 5, 7], letterSteps: [0, 3, 4], suffix: 'sus4', group: 'Sixth / sus / add' }],
  ['7sus4', { intervals: [0, 5, 7, 10], letterSteps: [0, 3, 4, 6], suffix: '7sus4', optional: [7], group: 'Sixth / sus / add' }],
  ['9sus4', { intervals: [0, 2, 5, 7, 10], letterSteps: [0, 1, 3, 4, 6], suffix: '9sus4', optional: [7], group: 'Sixth / sus / add' }],
  ['add9', { intervals: [0, 2, 4, 7], letterSteps: [0, 1, 2, 4], suffix: 'add9', group: 'Sixth / sus / add' }],
  ['madd9', { intervals: [0, 2, 3, 7], letterSteps: [0, 1, 2, 4], suffix: 'madd9', group: 'Sixth / sus / add' }],
  ['9', { intervals: [0, 2, 4, 7, 10], letterSteps: [0, 1, 2, 4, 6], suffix: '9', optional: [7], group: 'Extended' }],
  ['maj9', { intervals: [0, 2, 4, 7, 11], letterSteps: [0, 1, 2, 4, 6], suffix: 'maj9', optional: [7], group: 'Extended' }],
  ['m9', { intervals: [0, 2, 3, 7, 10], letterSteps: [0, 1, 2, 4, 6], suffix: 'm9', optional: [7], group: 'Extended' }],
  ['11', { intervals: [0, 2, 4, 5, 7, 10], letterSteps: [0, 1, 2, 3, 4, 6], suffix: '11', optional: [2, 4, 7], group: 'Extended' }],
  ['m11', { intervals: [0, 2, 3, 5, 7, 10], letterSteps: [0, 1, 2, 3, 4, 6], suffix: 'm11', optional: [2, 7], group: 'Extended' }],
  ['13', { intervals: [0, 2, 4, 7, 9, 10], letterSteps: [0, 1, 2, 4, 5, 6], suffix: '13', optional: [2, 7], group: 'Extended' }],
  ['maj7♯5', { intervals: [0, 4, 8, 11], letterSteps: [0, 2, 4, 6], suffix: 'maj7♯5', group: 'Altered' }],
  ['7♯5', { intervals: [0, 4, 8, 10], letterSteps: [0, 2, 4, 6], suffix: '7♯5', group: 'Altered' }],
  ['7♭5', { intervals: [0, 4, 6, 10], letterSteps: [0, 2, 4, 6], suffix: '7♭5', group: 'Altered' }],
  ['7♭9', { intervals: [0, 1, 4, 7, 10], letterSteps: [0, 1, 2, 4, 6], suffix: '7♭9', optional: [7], group: 'Altered' }],
  ['7♯9', { intervals: [0, 3, 4, 7, 10], letterSteps: [0, 1, 2, 4, 6], suffix: '7♯9', optional: [7], group: 'Altered' }],
  ['maj7 shell', { intervals: [0, 4, 11], letterSteps: [0, 2, 6], suffix: 'maj7 (shell)', group: 'Shell' }],
  ['dom7 shell', { intervals: [0, 4, 10], letterSteps: [0, 2, 6], suffix: '7 (shell)', group: 'Shell' }],
  ['min7 shell', { intervals: [0, 3, 10], letterSteps: [0, 2, 6], suffix: 'm7 (shell)', group: 'Shell' }],
];

export const CHORDS: Record<string, ChordType> = Object.fromEntries(CHORD_TYPES);

/** The chord types under their headings, for the pickers (TICKET-037). */
export const CHORD_GROUPS = grouped(CHORD_TYPES);

/** The 17 spelled roots — both spellings of each black key, no B♯/E♯/C♭/F♭ (§2). */
export const ROOTS = [
  'C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'F', 'F♯', 'G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B',
];

/**
 * The root in `ROOTS` that sounds the same as a spelled name, for a chord that goes
 * to a root menu (TICKET-038): E♯ gives F. Of two that fit, a flat name takes the
 * flat one, so C𝄫 gives B♭.
 */
export function menuRoot(name: string): string {
  if (ROOTS.includes(name)) return name;
  const same = ROOTS.filter((r) => notePc(r) === notePc(name));
  const flat = /[♭𝄫]/u.test(name);
  return same.find((r) => r.includes('♭') === flat) ?? same[0];
}

/**
 * Every name `spell()` can produce: 7 letters × the -6..5 range of `wrap()`. A
 * chord slot can hold one the menus never offer, such as `C♭` or `E𝄫`, because
 * "Open in the Chord tab" stores a progression chord's spelled root unchanged
 * (TICKET-032 §3).
 */
export const SPELLED_ROOTS: ReadonlySet<string> = new Set(
  LETTERS.flatMap((l) => Array.from({ length: 12 }, (_, i) => l + accidentals(i - 6))),
);

const notesOf = (root: string, f: Formula) =>
  f.intervals.map((iv, i) => note(root, iv, f.letterSteps[i]));

export const scaleNotes = (root: string, scale: string) => notesOf(root, SCALES[scale]);

/**
 * A chord's tones. Its tensions are named an octave up: the 2nd reads `9` beside a
 * 3rd or a 7th, the 4th `11` beside a 3rd, the 6th `13` beside a 7th, so `sus2`,
 * `sus4` and `6` keep their plain numbers (TICKET-037).
 */
export function chordNotes(root: string, chord: string): Note[] {
  const { letterSteps } = CHORDS[chord];
  const third = letterSteps.includes(2);
  const seventh = letterSteps.includes(6);
  const tension: Record<number, boolean> = { 1: third || seventh, 3: third, 5: seventh };
  return notesOf(root, CHORDS[chord]).map((n, i) => {
    const step = letterSteps[i];
    return tension[step] ? { ...n, interval: n.interval.replace(/\d$/, String(step + 8)) } : n;
  });
}

/** The pitch classes a voicing of the chord has to sound: all but the optional ones (TICKET-037). */
export function requiredTones(root: string, chord: string): number[] {
  const { intervals, optional = [] } = CHORDS[chord];
  return intervals.filter((iv) => !optional.includes(iv)).map((iv) => mod(notePc(root) + iv, 12));
}

/**
 * The scales that, built on the chord's own root, hold all its tones, the optional ones
 * too, in `SCALES` order (TICKET-038). Compared by pitch class, so spelling plays no part.
 */
export function scalesFor(root: string, type: string): string[] {
  const tones = chordNotes(root, type).map((n) => n.pc);
  return Object.keys(SCALES).filter((scale) => {
    const pcs = scaleNotes(root, scale).map((n) => n.pc);
    return tones.every((pc) => pcs.includes(pc));
  });
}

/**
 * Semitone → letter step for a slash chord's bass, read chromatically: two
 * semitones is a 2nd (D♯/E♯), never a diminished 3rd. That keeps every bass to a
 * single accidental — `R ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7` — at the price of the
 * spellings sharp roots produce (TICKET-030).
 */
const BASS_LETTER_STEPS = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];

/**
 * The 12 basses a chord can take, indexed by semitones above the root. A pitch
 * class the chord already owns keeps the chord's own spelling, so C°7's bass
 * list reads B𝄫 like the dot on the neck does rather than contradicting it with
 * A — the four altered-fifth chords are where the two spellings diverge.
 */
export function bassOptions(root: string, chord: string): Note[] {
  const rootPc = notePc(root);
  const own = new Map(chordNotes(root, chord).map((n) => [mod(n.pc - rootPc, 12), n]));
  return BASS_LETTER_STEPS.map((step, semi) => own.get(semi) ?? note(root, semi, step));
}

/** First inversion, defined for every chord type — sus4 has no 3rd, but every
 *  formula has a second tone. */
export const defaultBass = (chord: string) => CHORDS[chord].intervals[1];

/** `bass` is semitones above the root, not a name: a stored name goes stale the
 *  moment the root changes, an offset never does. */
export const chordSymbol = (root: string, chord: string, bass?: number) =>
  root + CHORDS[chord].suffix + (bass === undefined ? '' : `/${bassOptions(root, chord)[bass].name}`);

/** `root` is spelled by the scale (`E♯`), so it can be outside `ROOTS`; `type` is a `CHORDS` key. */
export type DiatonicChord = {
  degree: number;
  numeral: string;
  symbol: string;
  root: string;
  type: string;
  notes: Note[];
};

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/**
 * A lower-case numeral already says minor, so it drops the suffix's leading `m`,
 * and `m7♭5` reads `ø7` (TICKET-038). The Progression tab's `numeralOf()` differs.
 */
function diatonicNumeral(degree: number, type: string): string {
  const { intervals, suffix } = CHORDS[type];
  const numeral = NUMERALS[degree - 1];
  if (intervals[1] !== 3) return numeral + suffix;
  return numeral.toLowerCase() + (type === 'm7♭5' ? 'ø7' : suffix.replace(/^m/, ''));
}

/**
 * Diatonic triads (`size` 3) or sevenths (4) of a 7-note scale (§7, TICKET-038).
 * Returns `[]` for the others — the rule is mechanical: 7 notes → the selector shows.
 */
export function diatonicChords(root: string, scale: string, size: 3 | 4): DiatonicChord[] {
  const scaleN = scaleNotes(root, scale);
  if (scaleN.length !== 7) return [];
  const semis = SCALES[scale].intervals;
  const steps = [0, 2, 4, 6].slice(0, size);

  return scaleN.map((tonic, i) => {
    const stack = steps.map((s) => mod(i + s, 7));
    // Interval of each stacked note above the chord's own root.
    const above = stack.map((d) => mod(semis[d] - semis[i], 12));
    // Letter steps have to match too, so that no other type fits by accident.
    // Every 7-note scale in `SCALES` finds a type on every degree (theory.test.ts).
    const [type] = CHORD_TYPES.find(
      ([, c]) => String(c.intervals) === String(above) && String(c.letterSteps) === String(steps),
    )!;

    return {
      degree: i + 1,
      numeral: diatonicNumeral(i + 1, type),
      symbol: chordSymbol(tonic.name, type),
      root: tonic.name,
      type,
      // Notes keep the scale's own spelling; only the role re-keys to this chord.
      notes: stack.map((d, k) => ({ ...scaleN[d], role: ROLES[steps[k]] })),
    };
  });
}

export const diatonicTriads = (root: string, scale: string) => diatonicChords(root, scale, 3);

// ---- pitch, tuning, audio frequency (§5, §6) ----------------------------------

export type Pitch = { note: string; octave: number };
export type Tuning = {
  name?: string;
  /** The open strings, without the capo. */
  strings: Pitch[];
  /** 1–11; absent means none. Frets then count from the capo, which is fret 0 (TICKET-041);
   *  `fretNumber` gives the number to show. */
  capo?: number;
};

/** Scientific pitch notation: middle C = C4 = MIDI 60, standard low E = E2 = 40. Knows no capo. */
export const midiOf = (p: Pitch) => (p.octave + 1) * 12 + notePc(p.note);

/** How players write tunings: sharps for C♯/F♯, flats for E♭/A♭/B♭. */
const TUNING_SPELLING = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

/** The inverse of `midiOf`, for naming a string the builder invents. */
export const pitchFromMidi = (midi: number): Pitch => ({
  note: TUNING_SPELLING[mod(midi, 12)],
  octave: Math.max(0, Math.floor(midi / 12) - 1),
});
/** The root of the open shape a capo turns into `root`: with capo 2 an A is held as a G (TICKET-041). */
export const shapeRoot = (root: string, capo: number): string => pitchFromMidi(60 + notePc(root) - capo).note;
export const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** The sounding pitch, capo included. `string` is an index into `tuning.strings`, ordered low→high. */
export const fretMidi = (tuning: Tuning, string: number, fret: number) =>
  midiOf(tuning.strings[string]) + (tuning.capo ?? 0) + fret;

export const LAST_FRET = 24;
/** The last usable fret, counted from the capo (TICKET-041). */
export const lastFret = (tuning: Tuning) => LAST_FRET - (tuning.capo ?? 0);
/** The number a fret has on the guitar, which is the one to show: `fret` counts from the capo, players from the nut. */
export const fretNumber = (tuning: Tuning, fret: number) => fret + (tuning.capo ?? 0);
/** The same strings and name with another capo. None, or 0, is stored as no field at all (TICKET-041). */
export const withCapo = ({ capo: _, ...rest }: Tuning, capo?: number): Tuning => (capo ? { ...rest, capo } : rest);

/** The position window: a 4–6 fret span highlighted in place on the whole neck (§4). */
export type FretWindow = { startFret: number; width: number };

export const PRESET_TUNINGS: Tuning[] = [
  { name: 'Standard', strings: pitches('E2 A2 D3 G3 B3 E4') },
  { name: 'Drop D', strings: pitches('D2 A2 D3 G3 B3 E4') },
  { name: 'Half-step down', strings: pitches('E♭2 A♭2 D♭3 G♭3 B♭3 E♭4') },
  { name: 'DADGAD', strings: pitches('D2 A2 D3 G3 A3 D4') },
  { name: 'Open G', strings: pitches('D2 G2 D3 G3 B3 D4') },
  { name: 'Open D', strings: pitches('D2 A2 D3 F♯3 A3 D4') },
  { name: 'All-fourths', strings: pitches('E2 A2 D3 G3 C4 F4') },
  { name: '7-string standard', strings: pitches('B1 E2 A2 D3 G3 B3 E4') },
  { name: 'Bass — standard', strings: pitches('E1 A1 D2 G2') },
  { name: 'Bass — drop D', strings: pitches('D1 A1 D2 G2') },
  { name: 'Bass — 5-string', strings: pitches('B0 E1 A1 D2 G2') },
  { name: 'Bass — 6-string', strings: pitches('B0 E1 A1 D2 G2 C3') },
];

function pitches(spec: string): Pitch[] {
  return spec.split(' ').map((s) => ({ note: s.slice(0, -1), octave: Number(s.slice(-1)) }));
}

export type Instrument = 'guitar' | 'bass';
/**
 * A bass if the highest open string is below G3. Told by the tuning, not by the note, so that a
 * 7-string guitar never changes timbre mid-scale; a capo changes nothing (TICKET-043).
 */
export const instrumentFor = (tuning: Tuning): Instrument =>
  Math.max(...tuning.strings.map(midiOf)) < 55 ? 'bass' : 'guitar';

/** Auto-label a tuning from its pitches, e.g. "E A D G C F" (§5). */
export const autoLabel = (t: Tuning) => t.strings.map((s) => s.note).join(' ');

/** The tuning part of favorite names and exported titles, e.g. "Standard — capo 2" (TICKET-041). */
export const tuningTitle = (t: Tuning) => `${t.name || autoLabel(t)}${t.capo ? ` — capo ${t.capo}` : ''}`;

/**
 * Soft, non-blocking warnings — any pitch set is accepted and save is never
 * disabled (§5).
 */
export function tuningWarnings(t: Tuning): string[] {
  const out: string[] = [];
  const midis = t.strings.map(midiOf);
  if (midis.some((m, i) => i > 0 && m <= midis[i - 1])) {
    out.push('Strings are not in ascending pitch order.');
  }
  if (midis.some((m, i) => i > 0 && Math.abs(m - midis[i - 1]) > 12)) {
    out.push('Some adjacent strings are more than an octave apart.');
  }
  return out;
}
