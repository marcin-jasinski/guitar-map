import { describe, expect, test } from 'vitest';
import {
  CHORDS,
  CHORD_GROUPS,
  PRESET_TUNINGS,
  ROOTS,
  SCALES,
  SCALE_GROUPS,
  bassOptions,
  chordNotes,
  chordSymbol,
  diatonicChords,
  diatonicTriads,
  freq,
  fretMidi,
  instrumentFor,
  lastFret,
  menuRoot,
  midiOf,
  notePc,
  pitchFromMidi,
  requiredTones,
  scaleNotes,
  scalesFor,
  shapeRoot,
  spell,
  tuningTitle,
  withCapo,
} from './theory';

const names = (ns: { name: string }[]) => ns.map((n) => n.name);

describe('note parsing', () => {
  test('pitch classes', () => {
    expect(notePc('C')).toBe(0);
    expect(notePc('F♯')).toBe(6);
    expect(notePc('G♭')).toBe(6);
    expect(notePc('B𝄫')).toBe(9);
  });
});

// The five cases the spec pins as the spelling engine's self-check (§Cross-cutting).
describe('spelling engine — spec self-check', () => {
  test('F♯ major spells E♯, not F', () => {
    expect(names(scaleNotes('F♯', 'Major (Ionian)'))).toEqual([
      'F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯',
    ]);
  });

  test('C blues = C E♭ F G♭ G B♭ (letter G twice)', () => {
    expect(names(scaleNotes('C', 'Minor blues'))).toEqual(['C', 'E♭', 'F', 'G♭', 'G', 'B♭']);
  });

  test('C minor pentatonic = C E♭ F G B♭', () => {
    expect(names(scaleNotes('C', 'Minor pentatonic'))).toEqual(['C', 'E♭', 'F', 'G', 'B♭']);
  });

  test("Cdim7's 7th is B𝄫", () => {
    expect(names(chordNotes('C', 'dim7'))).toEqual(['C', 'E♭', 'G♭', 'B𝄫']);
  });

  test('Caug = C E G♯', () => {
    expect(names(chordNotes('C', 'aug'))).toEqual(['C', 'E', 'G♯']);
  });

  test('A♯ major reaches a double sharp (C𝄪)', () => {
    expect(names(scaleNotes('A♯', 'Major (Ionian)'))[2]).toBe('C𝄪');
  });
});

describe('the six scales of TICKET-042', () => {
  test.each([
    ['C', 'Major blues', 'C D E♭ E G A'],
    ['E', 'Phrygian dominant', 'E F G♯ A B C D'],
    ['C', 'Altered (super Locrian)', 'C D♭ E♭ F♭ G♭ A♭ B♭'],
    ['C', 'Whole tone', 'C D E F♯ G♯ B♭'],
    ['C', 'Diminished (whole–half)', 'C D E♭ F G♭ A♭ A B'],
    ['C', 'Diminished (half–whole)', 'C D♭ E♭ E F♯ G A B♭'],
  ])('%s %s = %s', (root, scale, expected) => {
    expect(names(scaleNotes(root, scale)).join(' ')).toBe(expected);
  });

  test('they come after the existing scales, and the picker lists every scale once under four headings', () => {
    expect(Object.keys(SCALES).slice(12)).toEqual([
      'Major blues', 'Phrygian dominant', 'Altered (super Locrian)',
      'Whole tone', 'Diminished (whole–half)', 'Diminished (half–whole)',
    ]);
    expect(SCALE_GROUPS.map(({ label, types }) => [label, types])).toEqual([
      ['Major modes', ['Major (Ionian)', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Locrian']],
      ['Minor', ['Natural minor (Aeolian)', 'Harmonic minor', 'Melodic minor (asc.)']],
      ['Pentatonic and blues', ['Minor pentatonic', 'Major pentatonic', 'Minor blues', 'Major blues']],
      ['Dominant and symmetric', [
        'Phrygian dominant', 'Altered (super Locrian)', 'Whole tone', 'Diminished (whole–half)', 'Diminished (half–whole)',
      ]],
    ]);
    expect(SCALE_GROUPS.flatMap(({ types }) => types).sort()).toEqual(Object.keys(SCALES).sort());
  });
});

describe('spelling engine — letter arithmetic', () => {
  test('one letter per degree in every 7-note scale, from every root', () => {
    const sevens = Object.keys(SCALES).filter((s) => SCALES[s].intervals.length === 7);
    for (const root of ['C', 'F♯', 'G♭', 'A♯', 'E♭', 'B']) {
      for (const s of sevens) {
        const letters = scaleNotes(root, s).map((n) => n.name[0]);
        expect(new Set(letters).size, `${root} ${s}`).toBe(7);
      }
    }
  });

  test('spelled names always match their pitch class', () => {
    for (const root of ['C', 'D♭', 'F♯', 'A♯']) {
      for (const c of Object.keys(CHORDS)) {
        for (const n of chordNotes(root, c)) expect(notePc(n.name)).toBe(n.pc);
      }
    }
  });

  test('spell() is pure letter-step + accidental', () => {
    expect(spell('C', 11, 6)).toBe('B');
    expect(spell('C', 10, 6)).toBe('B♭');
    expect(spell('E♭', 4, 2)).toBe('G');
  });
});

describe('interval + degree labels', () => {
  test('minor 7th chord labels', () => {
    expect(chordNotes('C', 'min7').map((n) => n.interval)).toEqual(['R', '♭3', '5', '♭7']);
  });

  test('scale degrees are 1..7', () => {
    expect(scaleNotes('C', 'Dorian').map((n) => n.degree)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });

  test('roles drive colour: root / 3rd / 5th / 7th', () => {
    expect(chordNotes('C', 'maj7').map((n) => n.role)).toEqual(['root', '3rd', '5th', '7th']);
    expect(chordNotes('C', 'sus4').map((n) => n.role)).toEqual(['root', 'other', '5th']);
  });
});

describe('optional chord tones (TICKET-037)', () => {
  test('of the first 16 types, only maj7, min7 and dom7 may drop a tone: the 5th', () => {
    const first16 = [
      'major', 'minor', 'dim', 'aug', 'maj7', 'min7', 'dom7', 'm7♭5', 'dim7',
      'sus2', 'sus4', '6', 'add9', 'maj7 shell', 'dom7 shell', 'min7 shell',
    ];
    for (const type of first16) {
      const expected = ['maj7', 'min7', 'dom7'].includes(type) ? [7] : undefined;
      expect(CHORDS[type].optional, type).toEqual(expected);
    }
  });

  test('required tones are the pitch classes of the others', () => {
    expect(requiredTones('B♭', 'dom7')).toEqual([notePc('B♭'), notePc('D'), notePc('A♭')]);
    expect(requiredTones('B♭', 'major')).toEqual([notePc('B♭'), notePc('D'), notePc('F')]);
  });
});

describe('extended and altered chords (TICKET-037)', () => {
  test('there are 33 types, the 17 new ones as the brief lists them', () => {
    const added = {
      'm6': [[0, 3, 7, 9], [0, 2, 4, 5], undefined],
      '6/9': [[0, 2, 4, 7, 9], [0, 1, 2, 4, 5], undefined],
      'madd9': [[0, 2, 3, 7], [0, 1, 2, 4], undefined],
      'mMaj7': [[0, 3, 7, 11], [0, 2, 4, 6], [7]],
      'maj7♯5': [[0, 4, 8, 11], [0, 2, 4, 6], undefined],
      '7♯5': [[0, 4, 8, 10], [0, 2, 4, 6], undefined],
      '7♭5': [[0, 4, 6, 10], [0, 2, 4, 6], undefined],
      '7sus4': [[0, 5, 7, 10], [0, 3, 4, 6], [7]],
      '9sus4': [[0, 2, 5, 7, 10], [0, 1, 3, 4, 6], [7]],
      '9': [[0, 2, 4, 7, 10], [0, 1, 2, 4, 6], [7]],
      'maj9': [[0, 2, 4, 7, 11], [0, 1, 2, 4, 6], [7]],
      'm9': [[0, 2, 3, 7, 10], [0, 1, 2, 4, 6], [7]],
      '7♭9': [[0, 1, 4, 7, 10], [0, 1, 2, 4, 6], [7]],
      '7♯9': [[0, 3, 4, 7, 10], [0, 1, 2, 4, 6], [7]],
      '11': [[0, 2, 4, 5, 7, 10], [0, 1, 2, 3, 4, 6], [2, 4, 7]],
      'm11': [[0, 2, 3, 5, 7, 10], [0, 1, 2, 3, 4, 6], [2, 7]],
      '13': [[0, 2, 4, 7, 9, 10], [0, 1, 2, 4, 5, 6], [2, 7]],
    };
    expect(Object.keys(CHORDS)).toHaveLength(33);
    for (const [type, [intervals, letterSteps, optional]] of Object.entries(added)) {
      expect(CHORDS[type], type).toEqual({ intervals, letterSteps, suffix: type, optional, group: expect.any(String) });
    }
  });

  test('the pickers list every type once, under six headings in a fixed order', () => {
    expect(CHORD_GROUPS.map(({ label, types }) => [label, types])).toEqual([
      ['Triads', ['major', 'minor', 'dim', 'aug']],
      ['Sevenths', ['maj7', 'min7', 'dom7', 'm7♭5', 'dim7', 'mMaj7']],
      ['Sixth / sus / add', ['6', 'm6', '6/9', 'sus2', 'sus4', '7sus4', '9sus4', 'add9', 'madd9']],
      ['Extended', ['9', 'maj9', 'm9', '11', 'm11', '13']],
      ['Altered', ['maj7♯5', '7♯5', '7♭5', '7♭9', '7♯9']],
      ['Shell', ['maj7 shell', 'dom7 shell', 'min7 shell']],
    ]);
    expect(CHORD_GROUPS.flatMap(({ types }) => types).sort()).toEqual(Object.keys(CHORDS).sort());
  });

  test('altered and extended tones are spelled by their letter', () => {
    expect(names(chordNotes('C', '7♯9'))).toEqual(['C', 'D♯', 'E', 'G', 'B♭']);
    expect(names(chordNotes('C', '7♭9'))).toEqual(['C', 'D♭', 'E', 'G', 'B♭']);
    expect(names(chordNotes('E♭', '7♭5'))).toEqual(['E♭', 'G', 'B𝄫', 'D♭']);
    expect(names(chordNotes('C', '13'))).toEqual(['C', 'D', 'E', 'G', 'A', 'B♭']);
  });

  test.each([
    ['add9', 'R 9 3 5'],
    ['madd9', 'R 9 ♭3 5'],
    ['9', 'R 9 3 5 ♭7'],
    ['maj9', 'R 9 3 5 7'],
    ['m9', 'R 9 ♭3 5 ♭7'],
    ['13', 'R 9 3 5 13 ♭7'],
    ['11', 'R 9 3 11 5 ♭7'],
    ['m11', 'R 9 ♭3 11 5 ♭7'],
    ['7♯9', 'R ♯9 3 5 ♭7'],
    ['7♭9', 'R ♭9 3 5 ♭7'],
    ['9sus4', 'R 9 4 5 ♭7'],
    ['7sus4', 'R 4 5 ♭7'],
    ['6/9', 'R 9 3 5 6'],
    ['6', 'R 3 5 6'],
    ['m6', 'R ♭3 5 6'],
    ['sus2', 'R 2 5'],
    ['sus4', 'R 4 5'],
  ])('%s reads %s', (type, labels) => {
    expect(chordNotes('C', type).map((n) => n.interval).join(' ')).toBe(labels);
  });

  test('scale labels stay within the octave', () => {
    for (const scale of Object.keys(SCALES)) {
      for (const n of scaleNotes('C', scale)) expect(n.interval, scale).toMatch(/^(R|[♭♯]?[2-7])$/);
    }
    expect(scaleNotes('C', 'Phrygian').map((n) => n.interval)).toEqual(['R', '♭2', '♭3', '4', '5', '♭6', '♭7']);
    expect(scaleNotes('C', 'Major (Ionian)').map((n) => n.interval)).toEqual(['R', '2', '3', '4', '5', '6', '7']);
  });

  test("a bass reads as the chord's own tension, or plainly when it is foreign", () => {
    expect(bassOptions('C', '9')[2]).toMatchObject({ name: 'D', interval: '9' });
    expect(bassOptions('C', '7♯9')[3]).toMatchObject({ name: 'D♯', interval: '♯9' });
    expect(bassOptions('C', 'major')[2]).toMatchObject({ name: 'D', interval: '2' });
    expect(bassOptions('C', '9')[9]).toMatchObject({ name: 'A', interval: '6' });
  });
});

describe('chord symbols', () => {
  test('key-correct symbols', () => {
    expect(chordSymbol('C', 'major')).toBe('C');
    expect(chordSymbol('E♭', 'min7')).toBe('E♭m7');
    expect(chordSymbol('F♯', 'dim')).toBe('F♯°');
  });
});

describe('diatonic triads (§7)', () => {
  test('C major gives I ii iii IV V vi vii°', () => {
    const t = diatonicTriads('C', 'Major (Ionian)');
    expect(t.map((x) => x.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(t.map((x) => x.symbol)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']);
  });

  test('harmonic minor has the augmented III+', () => {
    const t = diatonicTriads('A', 'Harmonic minor');
    expect(t.map((x) => x.numeral)).toEqual(['i', 'ii°', 'III+', 'iv', 'V', 'VI', 'vii°']);
  });

  test('triad notes carry root/3rd/5th roles keyed to the triad root', () => {
    const v = diatonicTriads('C', 'Major (Ionian)')[4]; // V = G major
    expect(v.notes.map((n) => n.name)).toEqual(['G', 'B', 'D']);
    expect(v.notes.map((n) => n.role)).toEqual(['root', '3rd', '5th']);
  });

  test('no triads for 5/6-note scales — the selector hides', () => {
    expect(diatonicTriads('C', 'Minor blues')).toEqual([]);
    expect(diatonicTriads('C', 'Major pentatonic')).toEqual([]);
  });

  test('of the TICKET-042 scales, only the two with 7 notes have triads', () => {
    const symbols = (root: string, scale: string) => diatonicTriads(root, scale).map((t) => t.symbol);
    expect(symbols('E', 'Phrygian dominant')).toEqual(['E', 'F', 'G♯°', 'Am', 'B°', 'C+', 'Dm']);
    expect(symbols('C', 'Altered (super Locrian)')).toEqual(['C°', 'D♭m', 'E♭m', 'F♭+', 'G♭', 'A♭', 'B♭°']);
    for (const scale of ['Major blues', 'Whole tone', 'Diminished (whole–half)', 'Diminished (half–whole)']) {
      expect(diatonicTriads('C', scale), scale).toEqual([]);
    }
  });
});

describe('diatonic chords (TICKET-038)', () => {
  const sevenNote = Object.keys(SCALES).filter((s) => SCALES[s].intervals.length === 7);

  test('C major sevenths', () => {
    const c = diatonicChords('C', 'Major (Ionian)', 4);
    expect(c.map((x) => x.symbol)).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7♭5']);
    expect(c.map((x) => x.numeral)).toEqual(['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7']);
  });

  test('A harmonic minor sevenths', () => {
    const c = diatonicChords('A', 'Harmonic minor', 4);
    expect(c.map((x) => x.symbol)).toEqual(['AmMaj7', 'Bm7♭5', 'Cmaj7♯5', 'Dm7', 'E7', 'Fmaj7', 'G♯°7']);
    expect(c.map((x) => x.numeral)).toEqual(['iMaj7', 'iiø7', 'IIImaj7♯5', 'iv7', 'V7', 'VImaj7', 'vii°7']);
  });

  test('every degree of every 7-note scale is a known chord, on every root', () => {
    expect(sevenNote).toHaveLength(11);
    const tones = (ns: { pc: number; name: string }[]) => ns.map(({ pc, name }) => ({ pc, name }));
    for (const scale of sevenNote) {
      for (const root of ROOTS) {
        for (const size of [3, 4] as const) {
          const chords = diatonicChords(root, scale, size);
          expect(chords).toHaveLength(7);
          for (const c of chords) {
            const at = `${root} ${scale}, degree ${c.degree}, size ${size}`;
            expect(Object.keys(CHORDS), at).toContain(c.type);
            expect(tones(c.notes), at).toEqual(tones(chordNotes(c.root, c.type)));
            // The notes are the scale's own, stacked in thirds; only the role changes.
            const own = scaleNotes(root, scale);
            const roles = ['root', '3rd', '5th', '7th'].slice(0, size);
            expect(c.notes, at).toEqual(roles.map((role, k) => ({ ...own[(c.degree - 1 + 2 * k) % 7], role })));
            expect(c.root, at).toBe(own[c.degree - 1].name);
            expect(c.symbol, at).toBe(chordSymbol(c.root, c.type));
          }
        }
      }
    }
  });

  test('a seventh has four notes with their roles, spelled by the scale', () => {
    const vii = diatonicChords('F♯', 'Major (Ionian)', 4)[6];
    expect(vii.root).toBe('E♯');
    expect(vii.type).toBe('m7♭5');
    expect(names(vii.notes)).toEqual(['E♯', 'G♯', 'B', 'D♯']);
    expect(vii.notes.map((n) => n.role)).toEqual(['root', '3rd', '5th', '7th']);
    // Degree and interval stay the scale's own, as with triads.
    expect(vii.notes.map((n) => n.interval)).toEqual(['7', '2', '4', '6']);
  });

  test('triad numerals do not change: diminished and augmented on either case', () => {
    const numerals = diatonicTriads('C', 'Altered (super Locrian)').map((t) => t.numeral);
    expect(numerals).toEqual(['i°', 'ii', 'iii', 'IV+', 'V', 'VI', 'vii°']);
  });

  test('diatonicTriads is size 3; scales without 7 notes have no chords of either size', () => {
    for (const scale of Object.keys(SCALES)) {
      expect(diatonicTriads('C', scale), scale).toEqual(diatonicChords('C', scale, 3));
      if (sevenNote.includes(scale)) continue;
      expect(diatonicChords('C', scale, 3), scale).toEqual([]);
      expect(diatonicChords('C', scale, 4), scale).toEqual([]);
    }
  });
});

describe('menu roots (TICKET-038)', () => {
  test('a root the menus offer is unchanged', () => {
    expect(ROOTS.map(menuRoot)).toEqual(ROOTS);
  });

  test('any other name gives the enharmonic root, on its own side of the accidental', () => {
    const cases = { 'E♯': 'F', 'B♯': 'C', 'C♭': 'B', 'F♭': 'E', 'F𝄪': 'G', 'B𝄫': 'A', 'C𝄫': 'B♭', 'E𝄪': 'F♯' };
    for (const [name, root] of Object.entries(cases)) expect(menuRoot(name), name).toBe(root);
  });

  test('every degree of every 7-note scale on all 17 roots has a menu root of the same pitch', () => {
    const sevenNote = Object.keys(SCALES).filter((s) => SCALES[s].intervals.length === 7);
    for (const scale of sevenNote) {
      for (const root of ROOTS) {
        for (const { name, pc } of scaleNotes(root, scale)) {
          expect(ROOTS, `${root} ${scale}: ${name}`).toContain(menuRoot(name));
          expect(notePc(menuRoot(name)), `${root} ${scale}: ${name}`).toBe(pc);
        }
      }
    }
  });
});

describe('scales that fit a chord (TICKET-038)', () => {
  test('dom7 and maj7', () => {
    expect(scalesFor('C', 'dom7')).toEqual(['Mixolydian', 'Phrygian dominant', 'Diminished (half–whole)']);
    expect(scalesFor('C', 'maj7')).toEqual(['Major (Ionian)', 'Lydian']);
  });

  test('every tone counts, the optional 5th too', () => {
    const altered = 'Altered (super Locrian)';
    expect(scalesFor('C', '7♯9')).toEqual(['Diminished (half–whole)']);
    expect(scalesFor('C', '7♭9')).not.toContain(altered);
    for (const type of ['7♯5', '7♭5', 'dom7 shell']) expect(scalesFor('C', type), type).toContain(altered);
    expect(scalesFor('C', 'maj7♯5')).toEqual([]);
  });

  test('the root changes nothing, and results keep the order of SCALES', () => {
    for (const type of Object.keys(CHORDS)) {
      const fits = scalesFor('C', type);
      expect(fits, type).toEqual(Object.keys(SCALES).filter((s) => fits.includes(s)));
      for (const root of [...ROOTS, 'C♭', 'E𝄫']) expect(scalesFor(root, type), `${root} ${type}`).toEqual(fits);
    }
  });
});

describe('pitch, tuning and audio frequency (§6)', () => {
  test('scientific pitch notation → MIDI', () => {
    expect(midiOf({ note: 'C', octave: 4 })).toBe(60);
    expect(midiOf({ note: 'A', octave: 4 })).toBe(69);
    expect(midiOf({ note: 'E', octave: 2 })).toBe(40);
    // The low strings of a bass (TICKET-043).
    expect(midiOf({ note: 'B', octave: 0 })).toBe(23);
    expect(midiOf({ note: 'E', octave: 1 })).toBe(28);
  });

  test('A4 = 440 Hz', () => {
    expect(freq(69)).toBeCloseTo(440);
    expect(freq(57)).toBeCloseTo(220);
  });

  test('pitchFromMidi inverts midiOf, spelled the way tunings are written', () => {
    expect(pitchFromMidi(40)).toEqual({ note: 'E', octave: 2 });
    expect(pitchFromMidi(60)).toEqual({ note: 'C', octave: 4 });
    // A fourth below low E is B1, and a fourth below that is F♯1 — 7- and 8-string.
    expect(pitchFromMidi(35)).toEqual({ note: 'B', octave: 1 });
    expect(pitchFromMidi(30)).toEqual({ note: 'F♯', octave: 1 });
    // Lowered strings read as flats, so they match how players write them.
    expect(pitchFromMidi(39)).toEqual({ note: 'E♭', octave: 2 });
    for (const midi of [28, 33, 45, 59, 64, 88]) {
      expect(midiOf(pitchFromMidi(midi))).toBe(midi);
    }
  });

  test('fret pitch follows the tuning, not a hard-coded EADGBE', () => {
    const dropD = { strings: [{ note: 'D', octave: 2 }, { note: 'A', octave: 2 }] };
    expect(fretMidi(dropD, 0, 0)).toBe(38);
    expect(fretMidi(dropD, 0, 12)).toBe(50);
    expect(fretMidi(dropD, 1, 5)).toBe(50);
  });
});

describe('capo (TICKET-041)', () => {
  const standard = PRESET_TUNINGS[0];

  test('frets count from the capo, so with capo 2 the open low E sounds F♯2', () => {
    expect(fretMidi({ ...standard, capo: 2 }, 0, 0)).toBe(42);
    expect(fretMidi({ ...standard, capo: 2 }, 0, 3)).toBe(45);
    expect(fretMidi(standard, 0, 0)).toBe(40);
  });

  test('the last fret is 24 less the capo', () => {
    expect(lastFret(standard)).toBe(24);
    expect(lastFret({ ...standard, capo: 5 })).toBe(19);
    expect(lastFret({ ...standard, capo: 11 })).toBe(13);
  });

  test('a capo is put on, changed and taken off without touching the strings, and none is no field', () => {
    expect(withCapo(standard, 2)).toStrictEqual({ ...standard, capo: 2 });
    expect(withCapo({ ...standard, capo: 2 }, 5)).toStrictEqual({ ...standard, capo: 5 });
    expect(withCapo({ ...standard, capo: 2 }, 0)).toStrictEqual(standard);
    expect(withCapo({ ...standard, capo: 2 }, undefined)).toStrictEqual(standard);
    expect(standard).not.toHaveProperty('capo');
  });

  test('the shape root is the sounding root less the capo, spelled as in tunings', () => {
    expect(shapeRoot('A', 2)).toBe('G');
    expect(shapeRoot('C', 1)).toBe('B');
    expect(shapeRoot('C', 2)).toBe('B♭');
    expect(shapeRoot('D♯', 11)).toBe('E');
    // A progression can pass a root that is not in `ROOTS`.
    expect(shapeRoot('C♭', 2)).toBe('A');
    expect(shapeRoot('E♯', 1)).toBe('E');
    expect(shapeRoot('E𝄫', 2)).toBe('C');
  });

  test('a title names the capo after the tuning, and only when there is one', () => {
    expect(tuningTitle({ ...standard, capo: 2 })).toBe('Standard — capo 2');
    expect(tuningTitle({ strings: standard.strings, capo: 11 })).toBe('E A D G B E — capo 11');
    expect(tuningTitle(standard)).toBe('Standard');
    expect(tuningTitle({ name: '', strings: standard.strings })).toBe('E A D G B E');
  });
});

describe('bass tunings (TICKET-043)', () => {
  const GUITARS = [
    'Standard', 'Drop D', 'Half-step down', 'DADGAD', 'Open G', 'Open D', 'All-fourths', '7-string standard',
  ];
  const BASSES: [string, number[]][] = [
    ['Bass — standard', [28, 33, 38, 43]],
    ['Bass — drop D', [26, 33, 38, 43]],
    ['Bass — 5-string', [23, 28, 33, 38, 43]],
    ['Bass — 6-string', [23, 28, 33, 38, 43, 48]],
  ];

  test('the bass presets come after the guitar ones, whose indices stay', () => {
    expect(PRESET_TUNINGS.map((t) => t.name)).toEqual([...GUITARS, ...BASSES.map(([name]) => name)]);
    expect(PRESET_TUNINGS.slice(GUITARS.length).map((t) => t.strings.map(midiOf))).toEqual(BASSES.map(([, midis]) => midis));
  });

  test('every bass preset is a bass and every other one a guitar, with any capo', () => {
    PRESET_TUNINGS.forEach((t, i) => {
      for (let capo = 0; capo <= 11; capo++) {
        expect(instrumentFor(withCapo(t, capo)), `${t.name}, capo ${capo}`).toBe(i < GUITARS.length ? 'guitar' : 'bass');
      }
    });
  });

  test('G3 as the highest string by pitch, wherever it is, makes a guitar, and F♯3 a bass', () => {
    const top = (midi: number) => [[28, 33, 38, midi], [midi, 28, 33, 38]].map((m) => instrumentFor({ strings: m.map(pitchFromMidi) }));
    expect(top(54)).toEqual(['bass', 'bass']);
    expect(top(55)).toEqual(['guitar', 'guitar']);
  });
});
