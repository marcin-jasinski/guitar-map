import { describe, expect, test } from 'vitest';
import {
  CHORD_COLORS,
  board,
  cellMidis,
  chordVoicing,
  chordVoicings,
  effectiveLabelMode,
  fingering,
  findVoicings,
  identifyDots,
  inSelection,
  noteMap,
  rootAnchors,
  usableAnchors,
  playedPitches,
  type Board,
} from './view';
import { CHORDS, PRESET_TUNINGS, ROOTS, SCALES, autoLabel, bassOptions, chordNotes, chordSymbol, fretMidi, instrumentFor, midiOf, notePc, pitchFromMidi, requiredTones, type Tuning } from './theory';
import type { Content, Display } from './store.svelte';

const standard = PRESET_TUNINGS[0];
const guitars = PRESET_TUNINGS.filter((t) => instrumentFor(t) === 'guitar');
const basses = PRESET_TUNINGS.filter((t) => instrumentFor(t) === 'bass');
const win = { startFret: 5, width: 5 };
const dot = (c: Content, pc: number, mode: 'names' | 'degrees' | 'intervals' = 'names') =>
  noteMap(c, mode).get(pc)!;

const searched = new Map<string, readonly Board[]>();
/** The voicings of a chord in a preset tuning, searched once for all tests that go through many chords. */
function voicingsOf(tuning: Tuning, root: string, type: string): readonly Board[] {
  const key = [tuning.name, root, type].join('|');
  let found = searched.get(key);
  if (!found) {
    const dots = noteMap({ kind: 'chord', slots: [{ root, type }] }, 'names');
    found = chordVoicings(tuning, dots, notePc(root), requiredTones(root, type));
    searched.set(key, found);
  }
  return found;
}

describe('scale view', () => {
  const c: Content = { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null };

  test('all seven notes show, none faded', () => {
    const m = noteMap(c, 'names');
    expect(m.size).toBe(7);
    expect([...m.values()].every((d) => !d.faded)).toBe(true);
  });

  test('label mode switches names / degrees / intervals', () => {
    expect(dot(c, notePc('E'), 'names').label).toBe('E');
    expect(dot(c, notePc('E'), 'degrees').label).toBe('3');
    expect(dot(c, notePc('E'), 'intervals').label).toBe('3');
  });

  test('selecting a degree fades the rest and re-keys colour to the triad root (§7)', () => {
    const withV: Content = { ...c, degree: 5 } as Content; // V = G major
    const m = noteMap(withV, 'names');
    expect(m.get(notePc('G'))!.colors).toEqual(['var(--c-root)']);
    expect(m.get(notePc('B'))!.colors).toEqual(['var(--c-triad)']);
    expect(m.get(notePc('D'))!.colors).toEqual(['var(--c-fifth)']);
    expect(m.get(notePc('F'))!.faded).toBe(true);
    // The plain scale keeps its notes visible underneath.
    expect(m.size).toBe(7);
  });
});

describe('a selected degree with 7ths on (TICKET-038)', () => {
  const c: Content = { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: 5, sevenths: true }; // V7 = G7

  test('four notes are highlighted by role and the other scale tones are faded', () => {
    const colours = [...noteMap(c, 'names').values()].map((d) => [d.name, d.faded, ...d.colors]);
    expect(colours.sort()).toEqual([
      ['A', true, 'var(--c-scale)'],
      ['B', false, 'var(--c-triad)'],
      ['C', true, 'var(--c-scale)'],
      ['D', false, 'var(--c-fifth)'],
      ['E', true, 'var(--c-scale)'],
      ['F', false, 'var(--c-seventh)'],
      ['G', false, 'var(--c-root)'],
    ]);
  });

  test('without a degree the plain scale shows', () => {
    expect(noteMap({ ...c, degree: null }, 'names')).toEqual(
      noteMap({ kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null }, 'names'),
    );
  });
});

describe('chord and arpeggio views', () => {
  test('an arpeggio renders identically to the same single chord (§2)', () => {
    const chord = noteMap({ kind: 'chord', slots: [{ root: 'C', type: 'maj7' }] }, 'names');
    const arp = noteMap({ kind: 'arpeggio', root: 'C', chord: 'maj7' }, 'names');
    expect(arp).toEqual(chord);
  });

  test('the dots of a chord and an arpeggio read its tensions as 9 and 13 (TICKET-037)', () => {
    const chord: Content = { kind: 'chord', slots: [{ root: 'C', type: '13' }] };
    for (const c of [chord, { kind: 'arpeggio', root: 'C', chord: '13' } as Content]) {
      for (const [name, label] of [['D', '9'], ['A', '13']]) {
        expect(dot(c, notePc(name), 'intervals')).toMatchObject({ label, role: label });
      }
    }
  });

  test('only chord tones appear', () => {
    expect(noteMap({ kind: 'chord', slots: [{ root: 'C', type: 'major' }] }, 'names').size).toBe(3);
  });
});

describe('overlay (§9)', () => {
  const two: Content = { kind: 'chord', slots: [{ root: 'C', type: 'major' }, { root: 'A', type: 'minor' }] };

  test('colour switches from interval role to chord identity at 2 chords', () => {
    expect(dot(two, notePc('C')).colors).toEqual([CHORD_COLORS[0], CHORD_COLORS[1]]);
    expect(dot(two, notePc('G')).colors).toEqual([CHORD_COLORS[0]]);
  });

  test('shared notes split their fill and carry a numeric badge', () => {
    expect(dot(two, notePc('E')).colors).toHaveLength(2);
    expect(dot(two, notePc('E')).badge).toBe('1·2');
    expect(dot(two, notePc('G')).badge).toBe('1');
  });

  test('three chords split three ways', () => {
    const three: Content = {
      kind: 'chord',
      slots: [{ root: 'C', type: 'major' }, { root: 'A', type: 'minor' }, { root: 'F', type: 'major' }],
    };
    expect(dot(three, notePc('C')).colors).toHaveLength(3);
    expect(dot(three, notePc('C')).badge).toBe('1·2·3');
  });
});

describe('label mode locking', () => {
  test('overlay locks to names', () => {
    const two: Content = { kind: 'chord', slots: [{ root: 'C', type: 'major' }, { root: 'F', type: 'major' }] };
    expect(effectiveLabelMode(two, 'intervals')).toBe('names');
  });

  test('one chord keeps intervals but not degrees', () => {
    const one: Content = { kind: 'chord', slots: [{ root: 'C', type: 'major' }] };
    expect(effectiveLabelMode(one, 'intervals')).toBe('intervals');
    expect(effectiveLabelMode(one, 'degrees')).toBe('names');
  });

  test('scale keeps all three', () => {
    const s: Content = { kind: 'scale', root: 'C', scale: 'Dorian', degree: null };
    expect(effectiveLabelMode(s, 'degrees')).toBe('degrees');
  });
});

describe('which positions get drawn', () => {
  const POS: Display = { mode: 'position', octaves: 1, anchor: 0 };
  const WHOLE: Display = { mode: 'whole', octaves: 1, anchor: 0 };

  const at = (c: Content, display: Display, tuning = standard) =>
    board(tuning, win, c, noteMap(c, 'names'), display);
  const frets = (b: Board) => [...b.cells].map((k) => Number(k.split(':')[1]));
  const perString = (b: Board) => {
    const counts = new Map<string, number>();
    for (const k of b.cells) {
      const s = k.split(':')[0];
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    return [...counts.values()];
  };

  const scale: Content = { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null };
  const chord: Content = { kind: 'chord', slots: [{ root: 'C', type: 'major' }] };
  const arp: Content = { kind: 'arpeggio', root: 'C', chord: 'major' };
  const overlay: Content = {
    kind: 'chord',
    slots: [{ root: 'C', type: 'major' }, { root: 'A', type: 'minor' }],
  };

  test('position mode draws nothing outside the window', () => {
    // A single chord is exempt: it steps through shapes, not window positions.
    for (const c of [scale, arp, overlay]) {
      expect(frets(at(c, POS)).every((f) => f >= 5 && f <= 9), c.kind).toBe(true);
    }
  });

  test('a single chord ignores the window and follows its shape index instead', () => {
    const dots = noteMap(chord, 'names');
    const shapes = chordVoicings(standard, dots, notePc('C'), requiredTones('C', 'major'));
    const first = board(standard, { startFret: 5, width: 5 }, chord, dots, POS);
    const same = board(standard, { startFret: 17, width: 4 }, chord, dots, POS);
    expect([...same.cells]).toEqual([...first.cells]);
    expect([...first.cells]).toEqual([...shapes[0].cells]);

    const second = board(standard, win, chord, dots, { ...POS, anchor: 1 });
    expect([...second.cells]).not.toEqual([...first.cells]);
  });

  test('scales and arpeggios keep the full in-position pattern', () => {
    expect(perString(at(scale, POS)).some((n) => n > 1)).toBe(true);
    expect(perString(at(arp, POS)).some((n) => n > 1)).toBe(true);
  });

  test('an overlay is not thinned, since the overlaps are the point', () => {
    expect(perString(at(overlay, POS)).some((n) => n > 1)).toBe(true);
  });

  test('whole-neck mode restores every occurrence, open strings included', () => {
    const b = at(scale, WHOLE);
    expect(frets(b)).toContain(0);
    expect(frets(b)).toContain(24);
    expect(b.cells.size).toBeGreaterThan(at(scale, POS).cells.size);
  });

  test('whole-neck mode does not thin chords either', () => {
    expect(perString(at(chord, WHOLE)).some((n) => n > 1)).toBe(true);
  });

  test('the board follows the tuning, so a 7-string neck fills 7 rows', () => {
    const b = at(scale, POS, PRESET_TUNINGS[7]);
    expect(new Set([...b.cells].map((k) => k.split(':')[0])).size).toBe(7);
  });
});

describe('octave mode', () => {
  const scale: Content = { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null };
  const arp: Content = { kind: 'arpeggio', root: 'C', chord: 'major' };
  const display = (octaves: number, anchor = 0): Display => ({ mode: 'octaves', octaves, anchor });
  const at = (c: Content, d: Display) => board(standard, win, c, noteMap(c, 'names'), d);
  const cellsOf = (b: Board) => [...b.cells].map((k) => k.split(':').map(Number));
  const midis = (b: Board) => cellsOf(b).map(([s, f]) => fretMidi(standard, s, f));

  test('root positions come from every string and keep same-pitch duplicates', () => {
    const roots = rootAnchors(standard, scale);
    expect(roots.map((a) => a.midi)).toEqual([...roots.map((a) => a.midi)].sort((a, b) => a - b));
    expect(roots.every((a) => a.midi % 12 === 0)).toBe(true);
    expect(new Set(roots.map((a) => a.string)).size).toBe(6);
    // C4 is reachable on the D, G and B strings: three different places to start.
    expect(roots.filter((a) => a.midi === 60).length).toBeGreaterThan(1);
  });

  test('each pitch is drawn once — one path, not every duplicate on the neck', () => {
    for (const count of [1, 2, 3]) {
      const b = at(scale, display(count, 0));
      const m = midis(b);
      expect(new Set(m).size, `${count} oct`).toBe(m.length);
    }
  });

  test('the path starts on the active root and closes an octave up', () => {
    const anchor = usableAnchors(standard, scale, noteMap(scale, 'names'), 2)[0];
    const m = midis(at(scale, display(2, 0)));
    expect(Math.min(...m)).toBe(anchor.midi);
    expect(Math.max(...m)).toBe(anchor.midi + 24);
  });

  test('it draws far fewer notes than every position in the range would', () => {
    const b = at(scale, display(2, 0));
    const anchor = usableAnchors(standard, scale, noteMap(scale, 'names'), 2)[0];
    let everywhere = 0;
    for (let s = 0; s < 6; s++) {
      for (let f = 0; f <= 24; f++) {
        const midi = fretMidi(standard, s, f);
        if (midi >= anchor.midi && midi <= anchor.midi + 24 && [0, 2, 4, 5, 7, 9, 11].includes(midi % 12)) {
          everywhere++;
        }
      }
    }
    expect(b.cells.size).toBeLessThan(everywhere / 2);
  });

  test('the shape stays under the hand: at most three notes per string, in reach', () => {
    for (const anchorIndex of [0, 1, 2, 3]) {
      const b = at(scale, display(2, anchorIndex));
      const byString = new Map<number, number[]>();
      for (const [s, f] of cellsOf(b)) byString.set(s, [...(byString.get(s) ?? []), f]);
      for (const [s, frets] of byString) {
        expect(frets.length, `string ${s}`).toBeLessThanOrEqual(3);
        expect(Math.max(...frets) - Math.min(...frets), `string ${s}`).toBeLessThanOrEqual(4);
      }
    }
  });

  test('stepping the anchor moves to the next root position', () => {
    const anchors = usableAnchors(standard, scale, noteMap(scale, 'names'), 1);
    expect(Math.min(...midis(at(scale, display(1, 0))))).toBe(anchors[0].midi);
    expect(Math.min(...midis(at(scale, display(1, 1))))).toBe(anchors[1].midi);
  });

  test('anchors that could not complete the span are not offered', () => {
    const dots = noteMap(scale, 'names');
    const one = usableAnchors(standard, scale, dots, 1);
    const three = usableAnchors(standard, scale, dots, 3);
    expect(three.length).toBeLessThan(one.length);
  });

  test('an out-of-range anchor clamps instead of blanking the board', () => {
    expect(at(scale, display(1, 999)).cells.size).toBeGreaterThan(0);
  });

  test('the other roots are offered as ghosts pointing at their own anchor', () => {
    const anchors = usableAnchors(standard, scale, noteMap(scale, 'names'), 2);
    const b = at(scale, display(2, 0));

    expect(b.ghosts.size).toBeGreaterThan(0);
    for (const [key, index] of b.ghosts) {
      const [s, f] = key.split(':').map(Number);
      // Every ghost is a real root, and its index selects that very position.
      expect(fretMidi(standard, s, f) % 12).toBe(notePc('C'));
      expect(anchors[index]).toMatchObject({ string: s, fret: f });
      // Ghosts never sit on a note the path already draws.
      expect(b.cells.has(key)).toBe(false);
    }
    expect(b.ghosts.has(`${anchors[0].string}:${anchors[0].fret}`)).toBe(false);
  });

  test('clicking a ghost gives exactly the board that anchor would', () => {
    const b = at(scale, display(2, 0));
    const [, index] = [...b.ghosts][0];
    const picked = at(scale, display(2, index));
    const anchors = usableAnchors(standard, scale, noteMap(scale, 'names'), 2);
    expect(Math.min(...midis(picked))).toBe(anchors[index].midi);
    expect([...picked.cells]).not.toEqual([...b.cells]);
  });

  test('only octave mode has ghosts — nothing else grows stray dots', () => {
    expect(at(scale, { mode: 'position', octaves: 1, anchor: 0 }).ghosts.size).toBe(0);
    expect(at(scale, { mode: 'whole', octaves: 1, anchor: 0 }).ghosts.size).toBe(0);
  });

  test('arpeggios get the same treatment, showing only chord tones', () => {
    const b = at(arp, display(2));
    const m = midis(b);
    expect(new Set(m).size).toBe(m.length);
    expect(new Set(m.map((x) => x % 12))).toEqual(new Set([0, 4, 7]));
  });
});

describe('identify view (TICKET-036)', () => {
  const c: Content = { kind: 'identify', frets: [null, 3, 2, 0, 1, 0] };

  test.each(['position', 'octaves', 'whole'] as const)('with Show on %s it draws exactly the set frets', (mode) => {
    const drawn = board(standard, win, c, noteMap(c, 'names'), { mode, octaves: 2, anchor: 3 });
    expect([...drawn.cells]).toEqual(['1:3', '2:2', '3:0', '4:1', '5:0']);
    expect(drawn.ghosts.size).toBe(0);
    expect(drawn.barre).toBeNull();
    expect(drawn.omits).toEqual([]);
  });

  test('it has no roots for the octave view to start from', () => {
    expect(usableAnchors(standard, c, noteMap(c, 'names'), 1)).toEqual([]);
  });

  test('its dots are neutral and always show note names', () => {
    for (const mode of ['names', 'degrees', 'intervals'] as const) {
      const dots = noteMap(c, mode);
      expect([...dots.keys()]).toEqual(Array.from({ length: 12 }, (_, pc) => pc));
      expect(dots.get(6)).toEqual({
        name: 'F♯', label: 'F♯', colors: ['var(--c-ext)'], faded: false, badge: '', role: 'note',
      });
    }
  });

  /** Name, colour, badge and spoken role of every note the frets sound. */
  const drawnDots = (frets: (number | null)[], tuning = standard) => {
    const dots = identifyDots(tuning, frets);
    const pcs = new Set(frets.flatMap((f, s) => (f === null ? [] : [fretMidi(tuning, s, f) % 12])));
    return [...pcs].map((pc) => {
      const { label, colors, badge, role } = dots.get(pc)!;
      return [label, ...colors, badge, role];
    });
  };

  test('with a match its dots have the best one\'s names and role colours', () => {
    expect(drawnDots([null, 3, 2, 0, 1, 0])).toEqual([
      ['C', 'var(--c-root)', '', 'R'], ['E', 'var(--c-triad)', '', '3'], ['G', 'var(--c-fifth)', '', '5'],
    ]);
    // Cm: the 3rd is E♭, spelled from the chord.
    expect(drawnDots([null, 3, 5, 5, 4, 3])).toContainEqual(['E♭', 'var(--c-triad)', '', '♭3']);
    // G7 without its 5th.
    expect(drawnDots([3, null, 3, 4, null, null])).toEqual([
      ['G', 'var(--c-root)', '', 'R'], ['F', 'var(--c-seventh)', '', '♭7'], ['B', 'var(--c-triad)', '', '3'],
    ]);
  });

  test('the bass of a slash chord has the badge, from the chord or foreign to it', () => {
    expect(drawnDots([0, 3, 2, 0, 1, 0])[0]).toEqual(['E', 'var(--c-triad)', 'B', '3']);
    // C E G over F♯.
    expect(drawnDots([2, 3, 2, 0, 1, 0])[0].slice(1, 3)).toEqual(['var(--c-ext)', 'B']);
  });

  test('without a match, or with too few notes, its dots stay neutral', () => {
    for (const frets of [[1, 10, 4, null, 6, null], [null, 3, null, 0, null, null], Array(6).fill(null)]) {
      expect(identifyDots(standard, frets)).toEqual(noteMap(c, 'names'));
    }
  });
});

describe('octave paths run through every octave asked for (TICKET-042)', () => {
  const NEW_SCALES = [
    'Major blues', 'Phrygian dominant', 'Altered (super Locrian)',
    'Whole tone', 'Diminished (whole–half)', 'Diminished (half–whole)',
  ];
  const HALF_WHOLE = 'Diminished (half–whole)';
  const COUNTS = [1, 2, 3];
  const scaleOf = (root: string, scale: string): Content => ({ kind: 'scale', root, scale, degree: null });
  const view = (tuning: Tuning, c: Content, display: Display, startFret = 0) =>
    board(tuning, { startFret, width: 5 }, c, noteMap(c, 'names'), display);
  const path = (tuning: Tuning, c: Content, octaves: number, anchor = 0) =>
    [...view(tuning, c, { mode: 'octaves', octaves, anchor }).cells];
  const anchorsOf = (tuning: Tuning, c: Content, octaves: number) =>
    usableAnchors(tuning, c, noteMap(c, 'names'), octaves);
  /** The scale's pitches from a root to the root that many octaves up. */
  const run = (scale: string, from: number, octaves: number) => [
    ...Array.from({ length: octaves }, (_, o) => SCALES[scale].intervals.map((i) => from + 12 * o + i)).flat(),
    from + 12 * octaves,
  ];

  test('a view that is complete within reach keeps its roots and its path', () => {
    // Literal values from before the stretch. The open low E would be complete only by stretching.
    const c = scaleOf('E', HALF_WHOLE);
    const roots = (octaves: number) => anchorsOf(standard, c, octaves).map((a) => `${a.string}:${a.fret}`).join(' ');
    expect(roots(1)).toBe('0:12 1:7 2:2 0:24 1:19 2:14 3:9 4:5 5:0 3:21 4:17 5:12');
    expect(roots(2)).toBe('0:12 1:7 2:2 0:24 1:19 2:14 3:9 4:5 5:0');
    expect(roots(3)).toBe('0:12 1:7 2:2');
    expect([0, 1, 2].map((anchor) => path(standard, c, 3, anchor).join(' '))).toEqual([
      '0:12 0:13 0:15 1:11 1:13 1:14 2:11 2:12 2:14 3:10 3:12 3:13 4:11 4:12 4:14 5:10 5:12 5:13 5:15 5:16 5:18 5:19 5:21 5:22 5:24',
      '1:7 1:8 1:10 2:6 2:8 2:9 3:6 3:7 3:9 4:6 4:8 4:9 5:6 5:7 5:9 5:10 5:12 5:13 5:15 5:16 5:18 5:19 5:21 5:22 5:24',
      '2:2 2:3 2:5 3:1 3:3 3:4 4:2 4:3 4:5 5:1 5:3 5:4 5:6 5:7 5:9 5:10 5:12 5:13 5:15 5:16 5:18 5:19 5:21 5:22 5:24',
    ]);
  });

  test.each(Object.keys(SCALES))('%s is complete from every root offered, in every preset guitar tuning', (scale) => {
    for (const tuning of guitars) for (const root of ROOTS) for (const octaves of COUNTS) {
      const c = scaleOf(root, scale);
      const label = `${tuning.name}, ${root}, ${octaves} oct`;
      const anchors = anchorsOf(tuning, c, octaves);
      expect(anchors.length, label).toBeGreaterThan(0);
      anchors.forEach((a, i) => {
        const { cells } = view(tuning, c, { mode: 'octaves', octaves, anchor: i });
        expect(cellMidis(tuning, cells), `${label}, root ${i}`).toEqual(run(scale, a.midi, octaves));
      });
    }
  });

  // The arpeggios that stopped early before the stretch.
  test.each(['sus4', '7sus4', '9sus4', '11', 'm11'])('the %s arpeggio runs through three octaves in every preset guitar tuning', (chord) => {
    for (const tuning of guitars) for (const root of ROOTS) {
      const c: Content = { kind: 'arpeggio', root, chord };
      const tones = new Set(CHORDS[chord].intervals.map((i) => i % 12));
      anchorsOf(tuning, c, 3).forEach((a, i) => {
        const expected = Array.from({ length: 37 }, (_, n) => n).filter((n) => tones.has(n % 12)).map((n) => a.midi + n);
        const { cells } = view(tuning, c, { mode: 'octaves', octaves: 3, anchor: i });
        expect(cellMidis(tuning, cells), `${tuning.name}, ${root}, root ${i}`).toEqual(expected);
      });
    }
  });

  test('half–whole from F in standard tuning draws all 25 notes of three octaves', () => {
    const cells = path(standard, scaleOf('F', HALF_WHOLE), 3);
    expect(cells).toHaveLength(25);
    expect([cells[0], cells.at(-1)]).toEqual(['0:1', '5:13']);
  });

  test('a string takes as many notes as the path needs, not one extra at most', () => {
    const openG = PRESET_TUNINGS.find((t) => t.name === 'Open G')!;
    const cells = path(openG, scaleOf('E♭', HALF_WHOLE), 3);
    expect(cells).toHaveLength(25);
    expect(cells.filter((k) => k.startsWith('1:'))).toEqual(['1:0', '1:2', '1:3', '1:5', '1:6']);
  });

  test.each<[string, Tuning]>([
    ['out of pitch order', { name: 'Reentrant', strings: [{ note: 'G', octave: 4 }, { note: 'C', octave: 4 }, { note: 'E', octave: 4 }, { note: 'A', octave: 4 }] }],
    ['with a gap of more than an octave', { name: 'Gap', strings: [{ note: 'E', octave: 1 }, { note: 'A', octave: 3 }, { note: 'D', octave: 4 }, { note: 'G', octave: 4 }] }],
  ])('a custom tuning %s draws each pitch once, even if the path is incomplete', (_, tuning) => {
    for (const scale of Object.keys(SCALES)) for (const root of ROOTS) for (const octaves of COUNTS) {
      const c = scaleOf(root, scale);
      anchorsOf(tuning, c, octaves).forEach((a, i) => {
        const midis = cellMidis(tuning, new Set(path(tuning, c, octaves, i)));
        const label = `${autoLabel(tuning)}, ${root} ${scale}, ${octaves} oct, root ${i}`;
        expect(midis[0], label).toBe(a.midi);
        expect(new Set(midis).size, label).toBe(midis.length);
      });
    }
  });

  test.each(NEW_SCALES)('%s is drawn in every view and preset tuning, and plays what is drawn', (scale) => {
    for (const tuning of PRESET_TUNINGS) for (const root of ROOTS) {
      const c = scaleOf(root, scale);
      const rootPc = notePc(root);
      const tones = new Set(SCALES[scale].intervals.map((i) => (rootPc + i) % 12));
      const drawn = (display: Display, startFret = 0) => {
        const { cells } = view(tuning, c, display, startFret);
        const midis = [...new Set(cellMidis(tuning, cells))].sort((a, b) => a - b);
        const label = `${tuning.name}, ${root}, ${display.mode} from fret ${startFret}`;
        expect(midis.length, label).toBeGreaterThan(0);
        expect(midis.every((m) => tones.has(m % 12)), label).toBe(true);
        return { cells, midis, label };
      };

      const boards = [
        drawn({ mode: 'position', octaves: 1, anchor: 0 }, 0),
        drawn({ mode: 'position', octaves: 1, anchor: 0 }, 7),
        drawn({ mode: 'octaves', octaves: 3, anchor: 0 }),
      ];
      for (const { cells, midis, label } of boards) {
        expect(playedPitches(tuning, cells, rootPc, false), label).toEqual(midis);
      }

      const { cells, midis, label } = drawn({ mode: 'whole', octaves: 1, anchor: 0 });
      const lowestRoot = midis.find((m) => m % 12 === rootPc)!;
      expect(playedPitches(tuning, cells, rootPc, true), label).toEqual(run(scale, lowestRoot, 1));
    }
  });
});

describe('chord voicings are playable', () => {
  const POS: Display = { mode: 'position', octaves: 1, anchor: 0 };

  const voice = (root: string, type: string, startFret: number) => {
    const c: Content = { kind: 'chord', slots: [{ root, type }] };
    const b = board(standard, { startFret, width: 5 }, c, noteMap(c, 'names'), POS);
    const shape = [...b.cells].map((k) => k.split(':').map(Number)).sort((a, z) => a[0] - z[0]);
    return { barre: b.barre, shape };
  };

  const cases: [string, string, number][] = [
    ['C', 'major', 5], ['C', 'maj7', 5], ['G', 'major', 0], ['A', 'minor', 0],
    ['F', 'major', 1], ['E♭', 'dom7', 3], ['B♭', 'min7', 5], ['D', 'sus4', 7],
    ['F♯', 'm7♭5', 9], ['A', 'dim7', 12], ['C', 'add9', 7], ['G', '6', 2],
  ];

  test('the root always sounds', () => {
    for (const [root, type, fret] of cases) {
      const pcs = voice(root, type, fret).shape.map(([s, f]) => fretMidi(standard, s, f) % 12);
      expect(pcs, root + type + ' at ' + fret).toContain(notePc(root));
    }
  });

  test('played strings of a triad are adjacent, with no muted string in the middle', () => {
    for (const [root, type, fret] of cases.filter(([, t]) => CHORDS[t].intervals.length === 3)) {
      const strings = voice(root, type, fret).shape.map(([s]) => s);
      expect(strings.at(-1)! - strings[0], root + type).toBe(strings.length - 1);
    }
  });

  test('every shape fits one hand: four fingers, five frets', () => {
    for (const [root, type, fret] of cases) {
      const { shape, barre } = voice(root, type, fret);
      const frets = shape.map(([, f]) => f).filter((f) => f > 0);
      const span = frets.length ? Math.max(...frets) - Math.min(...frets) : 0;
      expect(span, root + type + ' span').toBeLessThanOrEqual(5);

      const low = frets.length ? Math.min(...frets) : 0;
      const fingers = barre ? 1 + frets.filter((f) => f > low).length : frets.length;
      expect(fingers, root + type + ' fingers').toBeLessThanOrEqual(4);
    }
  });

  test('a barre is only claimed where one finger really could stop the run', () => {
    for (const [root, type, fret] of cases) {
      const { shape, barre } = voice(root, type, fret);
      if (!barre) continue;
      const byString = new Map(shape.map(([s, f]) => [s, f]));
      expect(barre.to, root + type).toBeGreaterThan(barre.from);
      for (let s = barre.from; s <= barre.to; s++) {
        const f = byString.get(s);
        if (f === undefined) continue;
        // Nothing in the run sits below the barre, and nothing is left open.
        expect(f, root + type + ' string ' + s).toBeGreaterThanOrEqual(barre.fret);
        expect(f).not.toBe(0);
      }
    }
  });

  test('it puts the root in the bass where the window allows one', () => {
    const { shape } = voice('C', 'major', 5);
    expect(fretMidi(standard, shape[0][0], shape[0][1]) % 12).toBe(notePc('C'));
  });

  test('it finds the chords guitarists actually play', () => {
    // Low string first, null for a string that is not played.
    const spell = (root: string, type: string, startFret: number) => {
      const { shape } = voice(root, type, startFret);
      const byString = new Map(shape.map(([s, f]) => [s, f]));
      return [...Array(6).keys()].map((s) => byString.get(s) ?? null);
    };
    expect(spell('E', 'major', 0)).toEqual([0, 2, 2, 1, 0, 0]);
    expect(spell('A', 'minor', 0)).toEqual([null, 0, 2, 2, 1, 0]);
    expect(spell('D', 'major', 0)).toEqual([null, null, 0, 2, 3, 2]);
    expect(spell('G', 'major', 0)).toEqual([3, 2, 0, 0, 0, 3]);
    expect(spell('F', 'major', 1)).toEqual([1, 3, 3, 2, 1, 1]);
  });

  test('a complete voicing is preferred over one in root position', () => {
    // A°7 in frets 12–16 can be complete or root-in-bass, not both.
    const { shape } = voice('A', 'dim7', 12);
    const pcs = shape.map(([s, f]) => fretMidi(standard, s, f) % 12);
    expect(new Set(pcs)).toEqual(new Set([9, 0, 3, 6]));
  });

  test('every slash voicing really has the bass on the bottom (TICKET-029)', () => {
    // The one invariant the whole feature rests on. If the hard filter in
    // voicing() ever softens back into a score, this is what catches it.
    const cases: [string, string, number][] = [
      ['C', 'major', 4],   // C/E — first inversion, bass is a chord tone
      ['C', 'major', 7],   // C/G — second inversion
      ['E♭', 'major', 2],  // E♭/F — bass foreign to the chord
      ['A', 'minor', 5],   // Am/D — foreign, and a fourth up
    ];
    for (const [root, type, bass] of cases) {
      const c: Content = { kind: 'chord', slots: [{ root, type, bass }] };
      const dots = noteMap(c, 'names');
      const bassPc = bassOptions(root, type)[bass].pc;
      const shapes = chordVoicings(standard, dots, notePc(root), requiredTones(root, type), bassPc);
      const label = chordSymbol(root, type, bass);

      expect(shapes.length, label).toBeGreaterThan(0);
      for (const s of shapes) {
        const midis = cellMidis(standard, s.cells);
        expect(midis[0] % 12, `${label} lowest note`).toBe(bassPc);
        // The chord is still the chord: its root has to sound somewhere.
        expect(midis.map((m) => m % 12), `${label} root`).toContain(notePc(root));
      }
    }
  });

  test('omits reports the truth when nothing complete is reachable', () => {
    const complete = board(
      standard, { startFret: 5, width: 5 },
      { kind: 'chord', slots: [{ root: 'E♭', type: 'dom7' }] },
      noteMap({ kind: 'chord', slots: [{ root: 'E♭', type: 'dom7' }] }, 'names'), POS,
    );
    expect(complete.omits).toEqual([]);

    // Only three frets of reach: something has to give, and it is declared.
    const cramped = board(
      standard, { startFret: 3, width: 4 },
      { kind: 'chord', slots: [{ root: 'A', type: 'dim7' }] },
      noteMap({ kind: 'chord', slots: [{ root: 'A', type: 'dim7' }] }, 'names'), POS,
    );
    expect(cramped.omits.length + cramped.cells.size).toBeGreaterThan(0);
  });
});

describe('partial barres and one interior mute (TICKET-032 §4)', () => {
  type Frets = (number | null)[];

  const boards = (root: string, type: string, bass?: number): readonly Board[] => {
    if (bass === undefined) return voicingsOf(standard, root, type);
    const c: Content = { kind: 'chord', slots: [{ root, type, bass }] };
    const bassPc = bassOptions(root, type)[bass].pc;
    return chordVoicings(standard, noteMap(c, 'names'), notePc(root), requiredTones(root, type), bassPc);
  };
  /** Low string first, null for a string that is not played. */
  const fretsOf = (b: Board): Frets => {
    const byString = new Map([...b.cells].map((k) => k.split(':').map(Number) as [number, number]));
    return standard.strings.map((_, s) => byString.get(s) ?? null);
  };
  const shapes = (root: string, type: string, bass?: number) => boards(root, type, bass).map(fretsOf);
  const interiorMutes = (shape: Frets) => {
    const played = shape.flatMap((f, s) => (f === null ? [] : [s]));
    return played.at(-1)! - played[0] + 1 - played.length;
  };

  test('one finger stops the top strings above the lowest fret', () => {
    expect(fingering([null, 3, 2, 3, 3, 3])).toEqual({ fingers: 3, barre: { fret: 3, from: 3, to: 5 } });
    // Also where an open string blocks the barre at the lowest fret.
    expect(fingering([1, 0, 1, 2, 3, 3])).toEqual({ fingers: 4, barre: { fret: 3, from: 4, to: 5 } });
  });

  test('a top run at the lowest fret is not a partial barre', () => {
    // The open string blocks the full barre, and the run does not replace it.
    expect(fingering([1, 0, 3, 2, 1, 1])).toEqual({ fingers: 5, barre: null });
  });

  test('a run that stops short of the highest string is not a partial barre', () => {
    expect(fingering([null, 3, 5, 5, 5, null])).toEqual({ fingers: 4, barre: null });
    expect(fingering([null, 2, 3, 3, 3, 0])).toEqual({ fingers: 4, barre: null });
  });

  test('a G7 shell has the shape with one muted string inside, and no barre across it', () => {
    const shell = boards('G', 'dom7 shell').find((b) => fretsOf(b).join() === [3, null, 3, 4, null, null].join());
    expect(shell).toBeDefined();
    expect(shell!.barre).toBeNull();
  });

  test('plain triads keep their barre chords and gain no interior mute', () => {
    expect(shapes('F', 'major')).toContainEqual([1, 3, 3, 2, 1, 1]);
    expect(shapes('C', 'major')).toContainEqual([null, 3, 5, 5, 5, 3]);
    expect(shapes('C', 'major').filter((s) => interiorMutes(s) > 0)).toEqual([]);
  });

  test('a 7th chord has at most one interior mute, on at most four strings, none open', () => {
    for (const type of ['maj7', 'min7', 'dom7', 'm7♭5', 'dim7']) {
      for (const root of ROOTS) {
        const muted = shapes(root, type).filter((s) => interiorMutes(s) > 0);
        expect(muted.length, root + type).toBeGreaterThan(0);
        for (const shape of muted) {
          const label = `${root}${type} ${shape.join('-')}`;
          expect(interiorMutes(shape), label).toBe(1);
          expect(shape.filter((f) => f !== null).length, label).toBeLessThanOrEqual(4);
          expect(shape, label).not.toContain(0);
        }
      }
    }
  });

  test.each(Object.keys(CHORDS))('every string under a barre is played: %s', (type) => {
    for (const root of ROOTS) {
      for (const b of boards(root, type)) {
        if (!b.barre) continue;
        const shape = fretsOf(b);
        const under = shape.slice(b.barre.from, b.barre.to + 1);
        expect(under, `${root}${type} ${shape.join('-')}`).not.toContain(null);
      }
    }
  });

  test('a foreign bass counts as a pitch class, a chord tone in the bass does not', () => {
    expect(shapes('C', 'major', 2)).toContainEqual([null, 5, null, 5, 5, 3]);
    for (const b of boards('C', 'major', 2)) {
      expect(cellMidis(standard, b.cells)[0] % 12, fretsOf(b).join('-')).toBe(notePc('D'));
    }
    expect(shapes('C', 'major', 4).filter((s) => interiorMutes(s) > 0)).toEqual([]);
    // C/B♭ and C7/B♭ are the same four notes, but only C7 may drop its 5th (TICKET-037).
    const slash = boards('C', 'major', 10);
    const seventh = boards('C', 'dom7', 10);
    expect(slash.length).toBeGreaterThan(0);
    expect(slash.filter((b) => b.omits.includes('G'))).toEqual([]);
    expect(seventh.some((b) => b.omits.includes('G'))).toBe(true);
    expect(seventh.length).toBeGreaterThan(slash.length);
  });

  test('no shape of any triad with a 5th has an interior mute, on any root', () => {
    for (const type of ['major', 'minor', 'dim', 'aug', 'sus2', 'sus4']) {
      for (const root of ROOTS) {
        const muted = shapes(root, type).filter((s) => interiorMutes(s) > 0);
        expect(muted, root + type).toEqual([]);
      }
    }
  });

  test('shells, 6 and add9 chords follow the one-mute rule too, and repeat no shape', () => {
    for (const type of ['maj7 shell', 'dom7 shell', 'min7 shell', '6', 'add9']) {
      for (const root of ROOTS) {
        const all = shapes(root, type);
        const muted = all.filter((s) => interiorMutes(s) > 0);
        expect(muted.length, root + type).toBeGreaterThan(0);
        expect(new Set(all.map((s) => s.join())).size, root + type).toBe(all.length);
        for (const shape of muted) {
          const label = `${root}${type} ${shape.join('-')}`;
          const frets = shape.filter((f) => f !== null);
          expect(interiorMutes(shape), label).toBe(1);
          expect(frets.length, label).toBeGreaterThanOrEqual(3);
          expect(frets.length, label).toBeLessThanOrEqual(4);
          expect(frets, label).not.toContain(0);
          expect(Math.max(...frets) - Math.min(...frets), label).toBeLessThanOrEqual(5);
          expect(fingering(shape).fingers, label).toBeLessThanOrEqual(4);
        }
      }
    }
  });

  test('a muted string blocks the barre at the lowest fret, and the partial barre is then tried', () => {
    expect(fingering([3, null, 3, 4, null, null])).toEqual({ fingers: 3, barre: null });
    expect(fingering([1, null, 1, 2, 3, 3])).toEqual({ fingers: 4, barre: { fret: 3, from: 4, to: 5 } });
  });

  test('each window keeps its adjacent-string winner beside the one-mute winner', () => {
    const g7 = shapes('G', 'dom7');
    expect(g7).toContainEqual([3, 2, 0, 0, 0, 1]);
    expect(g7.some((s) => interiorMutes(s) === 1)).toBe(true);
  });
});

describe('required chord tones (TICKET-037)', () => {
  function expectRequiredTones(tuning: Tuning, root: string, type: string) {
    const required = requiredTones(root, type);
    const shapes = voicingsOf(tuning, root, type);
    expect(shapes.length, root + type).toBeGreaterThan(0);
    for (const s of shapes) {
      const pcs = cellMidis(tuning, s.cells).map((m) => m % 12);
      expect(pcs, `${root}${type} ${[...s.cells]}`).toEqual(expect.arrayContaining(required));
    }
  }

  test.each(Object.keys(CHORDS))('%s has a shape on every root, and none omits a required tone', (type) => {
    for (const root of ROOTS) expectRequiredTones(standard, root, type);
  });

  test.each([
    ['C', '9', [null, 3, 2, 3, 3, 3]],
    ['G', '13', [3, null, 3, 4, 5, null]],
    ['C', '6/9', [null, 3, 2, 2, 3, 3]],
  ])('%s%s offers the shape guitarists play', (root, type, frets) => {
    const cells = frets.flatMap((f, s) => (f === null ? [] : [`${s}:${f}`]));
    expect(voicingsOf(standard, root, type).map((b) => [...b.cells].sort())).toContainEqual(cells);
  });

  test.each(guitars.map((t) => [t.name, t] as const))(
    'every extended or altered type has a shape in the guitar tuning %s, and none omits a required tone',
    (_, tuning) => {
      const added = [
        'm6', '6/9', 'madd9', 'mMaj7', 'maj7♯5', '7♯5', '7♭5', '7sus4', '9sus4',
        '9', 'maj9', 'm9', '7♭9', '7♯9', '11', 'm11', '13',
      ];
      for (const type of added) {
        for (const root of ['C', 'E♭', 'F♯']) expectRequiredTones(tuning, root, type);
      }
    },
  );

  test('where no shape sounds every required tone, the search drops the filter and omits says so', () => {
    // Four strings in unison: a 5-fret window reaches at most two tones of C°7.
    const unison: Tuning = { strings: Array.from({ length: 4 }, () => ({ note: 'C', octave: 3 })) };
    const dots = noteMap({ kind: 'chord', slots: [{ root: 'C', type: 'dim7' }] }, 'names');
    const shapes = chordVoicings(unison, dots, notePc('C'), requiredTones('C', 'dim7'));
    expect(shapes.length).toBeGreaterThan(0);
    expect(shapes).toEqual(chordVoicings(unison, dots, notePc('C'), []));
    for (const s of shapes) {
      const pcs = cellMidis(unison, s.cells).map((m) => m % 12);
      const silent = chordNotes('C', 'dim7').filter((n) => !pcs.includes(n.pc));
      expect(silent.length).toBeGreaterThan(0);
      expect([...s.omits].sort()).toEqual(silent.map((n) => n.name).sort());
    }
  });

  test('the fallback search still puts a slash bass underneath', () => {
    const unison: Tuning = { strings: Array.from({ length: 4 }, () => ({ note: 'C', octave: 3 })) };
    const dots = noteMap({ kind: 'chord', slots: [{ root: 'C', type: 'dim7', bass: 9 }] }, 'names');
    const bassPc = bassOptions('C', 'dim7')[9].pc;
    const shapes = chordVoicings(unison, dots, notePc('C'), requiredTones('C', 'dim7'), bassPc);
    expect(shapes.length).toBeGreaterThan(0);
    for (const s of shapes) {
      expect(s.omits.length, `${[...s.cells]}`).toBeGreaterThan(0);
      expect(cellMidis(unison, s.cells)[0] % 12, `${[...s.cells]}`).toBe(bassPc);
    }
  });

  test('the board steps through the same shapes as the stepper', () => {
    const slots = [
      { root: 'C', type: 'dom7' },
      { root: 'C', type: 'major', bass: 10 },
      { root: 'E♭', type: 'maj7 shell' },
    ];
    for (const slot of slots) {
      const c: Content = { kind: 'chord', slots: [slot] };
      const dots = noteMap(c, 'names');
      const { root, type, bass } = slot;
      const bassPc = bass === undefined ? undefined : bassOptions(root, type)[bass].pc;
      const shapes = chordVoicings(standard, dots, notePc(root), requiredTones(root, type), bassPc);
      shapes.forEach((shape, anchor) => {
        const drawn = board(standard, win, c, dots, { mode: 'position', octaves: 1, anchor });
        expect(drawn, `${chordSymbol(root, type, bass)} ${anchor}`).toEqual(shape);
      });
    }
  });
});

describe('pruning and remembering the voicing search (TICKET-037)', () => {
  const eight: Tuning = {
    strings: [{ note: 'F♯', octave: 1 }, ...PRESET_TUNINGS.find((t) => t.strings.length === 7)!.strings],
  };
  const unison: Tuning = { strings: Array.from({ length: 4 }, () => ({ note: 'C', octave: 3 })) };
  type Args = Parameters<typeof chordVoicings>;
  const args = (tuning: Tuning, root: string, type: string, bass?: number): Args => [
    tuning,
    noteMap({ kind: 'chord', slots: [{ root, type, bass }] }, 'names'),
    notePc(root),
    requiredTones(root, type),
    bass === undefined ? undefined : bassOptions(root, type)[bass].pc,
  ];
  /** In an order that `toEqual` checks, which it does not do for the cells of a `Set`. */
  const listed = (boards: readonly Board[]) => boards.map((b) => ({ ...b, cells: [...b.cells] }));

  test.each([
    ['plain', standard, 'C', 'major', undefined],
    ['seventh', standard, 'E♭', 'dom7', undefined],
    ['shell', standard, 'G', 'dom7 shell', undefined],
    ['slash', standard, 'F♯', 'dom7', 10],
    ['foreign bass', standard, 'C', 'major', 2],
    ['unfiltered fallback', unison, 'C', 'dim7', undefined],
    ['7 strings', PRESET_TUNINGS.find((t) => t.strings.length === 7)!, 'A', 'min7', undefined],
    ['8 strings', eight, 'G', 'dom7', undefined],
  ])('the pruned search finds what the plain one does: %s', (_, tuning, root, type, bass) => {
    const a = args(tuning, root, type, bass);
    const plain = findVoicings(...a, false);
    expect(plain.length).toBeGreaterThan(0);
    // Four strings in unison cannot hold a dim7 in one window, so this row is the fallback.
    if (tuning === unison) expect(plain.every((b) => b.omits.length > 0)).toBe(true);
    expect(listed(findVoicings(...a))).toEqual(listed(plain));
  });

  test('a remembered result equals a fresh one, on the first call and on a repeated one', () => {
    for (const a of [args(standard, 'D', 'min7'), args(standard, 'D', 'major', 4), args(unison, 'D', 'dim7')]) {
      const fresh = listed(findVoicings(...a));
      const first = chordVoicings(...a);
      expect(listed(first)).toEqual(fresh);
      expect(chordVoicings(...a)).toBe(first);
      expect(listed(first)).toEqual(fresh);
    }
  });

  test('the search does not run on the reactive tuning: each string is read a fixed few times', () => {
    // Stands in for the `$state` proxy of the app, where every read costs time.
    let reads = 0;
    const counted: ProxyHandler<object> = {
      get(target, key, receiver) {
        reads++;
        const value: unknown = Reflect.get(target, key, receiver);
        return typeof value === 'object' && value !== null ? new Proxy(value, counted) : value;
      },
    };
    // A tuning of its own, so that the result is not remembered yet.
    const plain: Tuning = { strings: ['D', 'A', 'D', 'F', 'A', 'E'].map((note, i) => ({ note, octave: 2 + (i >> 1) })) };
    const [, ...rest] = args(plain, 'G', '13');
    const found = chordVoicings(new Proxy<Tuning>(plain, counted), ...rest);
    // Reads for the key and the copy; the search itself makes hundreds of thousands.
    expect(reads).toBeGreaterThan(0);
    expect(reads).toBeLessThan(100);
    expect(found.length).toBeGreaterThan(0);
    expect(listed(found)).toEqual(listed(findVoicings(plain, ...rest)));
  });

  test('enharmonic chords name an omitted tone in their own spelling, whichever comes first', () => {
    const omitted = (tuning: Tuning, root: string) =>
      new Set(chordVoicings(...args(tuning, root, 'dom7', 10)).flatMap((b) => b.omits));
    const sharp = new Set(['C♯']);
    const flat = new Set(['D♭']);
    expect(omitted(standard, 'F♯')).toEqual(sharp);
    expect(omitted(standard, 'G♭')).toEqual(flat);
    // Without the bass the 5th is the only thing to spare, and standard tuning never needs to.
    const plain = chordVoicings(...args(standard, 'F♯', 'dom7'));
    expect(plain.flatMap((b) => b.omits)).toEqual([]);
    // The other order needs a tuning not asked about yet.
    expect(omitted(PRESET_TUNINGS[1], 'G♭')).toEqual(flat);
    expect(omitted(PRESET_TUNINGS[1], 'F♯')).toEqual(sharp);
  });

  test('the 200 latest results are kept, and a dropped one is found again', () => {
    // A tuning of its own, so that no other test has asked for these chords.
    const tuning: Tuning = { strings: ['C', 'E', 'G'].map((note) => ({ note, octave: 4 })) };
    const names = [...new Map(ROOTS.map((r) => [notePc(r), r])).values()];
    const all = ['major', 'minor'].flatMap((type) =>
      names.flatMap((root) => Array.from({ length: 12 }, (_, bass) => args(tuning, root, type, bass))),
    );
    const first = chordVoicings(...all[0]);
    for (const a of all.slice(1, 200)) chordVoicings(...a);
    expect(chordVoicings(...all[0])).toBe(first);
    chordVoicings(...all[200]);
    const again = chordVoicings(...all[0]);
    expect(again).not.toBe(first);
    expect(first.length).toBeGreaterThan(0);
    expect(listed(again)).toEqual(listed(first));
  });

  test('another tuning, bass or set of required tones gets its own result', () => {
    const [tuning, dots, root, required] = args(standard, 'C', 'dom7');
    const variants: Args[] = [
      [tuning, dots, root, required],
      [PRESET_TUNINGS[1], dots, root, required],
      // The same note names with the lowest string an octave up.
      [{ strings: [{ note: 'E', octave: 3 }, ...standard.strings.slice(1)] }, dots, root, required],
      // Pitch class 0 is a bass too, not the same as none.
      [tuning, dots, root, required, notePc('C')],
      // Bass on a chord tone, so that nothing but the bass differs.
      [tuning, dots, root, required, notePc('E')],
      [tuning, dots, root, required, notePc('G')],
      // Over its 7th, some shapes of C7 leave out the 5th unless it is required.
      [tuning, dots, root, required, notePc('B♭')],
      [tuning, dots, root, [...dots.keys()], notePc('B♭')],
    ];
    const fresh = variants.map((v) => listed(findVoicings(...v)));
    // The search must tell them apart, or the comparison below proves nothing.
    expect(new Set(fresh.map((f) => JSON.stringify(f))).size).toBe(variants.length);
    expect(variants.map((v) => listed(chordVoicings(...v)))).toEqual(fresh);
  });
});

describe('playback note selection (§6)', () => {
  /** The cells a position window draws for a chord, which is what playback reads. */
  const windowCells = (root: string, type: string, startFret: number, t = standard) => {
    const c: Content = { kind: 'arpeggio', root, chord: type };
    const pos: Display = { mode: 'position', octaves: 1, anchor: 0 };
    return board(t, { startFret, width: 5 }, c, noteMap(c, 'names'), pos).cells;
  };

  test('a voicing is at most one note per string, ascending, all chord tones', () => {
    const v = chordVoicing(standard, windowCells('C', 'major', 5), 'C', 'major');
    expect(v.length).toBeGreaterThan(2);
    expect(v.length).toBeLessThanOrEqual(standard.strings.length);
    expect(v).toEqual([...v].sort((a, b) => a - b));
    expect(new Set(v.map((m) => m % 12))).toEqual(new Set([0, 4, 7]));
  });

  test('the same chord sounds where it is drawn, not where the window used to be', () => {
    const low = chordVoicing(standard, windowCells('C', 'major', 0), 'C', 'major');
    const mid = chordVoicing(standard, windowCells('C', 'major', 5), 'C', 'major');
    const high = chordVoicing(standard, windowCells('C', 'major', 9), 'C', 'major');
    expect(low[0]).toBeLessThan(mid[0]);
    expect(mid[0]).toBeLessThan(high[0]);

    // And the same for a stepped voicing, where no window moves at all — the bug
    // that pinned playback to frets 5–9 however far up the neck the shape went.
    const dots = noteMap({ kind: 'chord', slots: [{ root: 'C', type: 'major' }] }, 'names');
    const shapes = chordVoicings(standard, dots, notePc('C'), requiredTones('C', 'major'));
    const lows = shapes.map((s) => chordVoicing(standard, s.cells, 'C', 'major')[0]);
    expect(new Set(lows).size).toBeGreaterThan(1);
    expect(lows.at(-1)!).toBeGreaterThan(lows[0]);
  });

  test('a slash chord sounds its bass, chord tone or not (TICKET-029)', () => {
    // E♭/F: F is no tone of E♭ major, so filtering cells by chord tones alone
    // drops it — you would see the slash and hear a plain E♭.
    const c: Content = { kind: 'chord', slots: [{ root: 'E♭', type: 'major', bass: 2 }] };
    const shape = chordVoicings(standard, noteMap(c, 'names'), notePc('E♭'), requiredTones('E♭', 'major'), notePc('F'))[0];
    const v = chordVoicing(standard, shape.cells, 'E♭', 'major', 2);
    expect(v.map((m) => m % 12)).toContain(notePc('F'));
  });

  test('playback is the drawn pitches; the whole neck is cut to one octave from the root', () => {
    const cells = new Set(['0:8', '1:3', '1:2', '0:12']); // C3, C3 again, B2, E3
    expect(playedPitches(standard, cells, notePc('C'), false)).toEqual([47, 48, 52]);
    const scale: Content = { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null };
    const whole = board(standard, win, scale, noteMap(scale, 'names'), { mode: 'whole', octaves: 1, anchor: 0 });
    const run = playedPitches(standard, whole.cells, notePc('C'), true);
    expect(run).toHaveLength(8);
    expect(run[0] % 12).toBe(notePc('C'));
    expect(run.at(-1)! - run[0]).toBe(12);
  });

  test('playback follows the tuning, not standard', () => {
    const dropD = PRESET_TUNINGS[1];
    expect(chordVoicing(dropD, windowCells('D', 'major', 0, dropD), 'D', 'major')[0]).toBe(38); // open low D
  });

  test('a selection clips what plays, so nothing sounds off the visible board', () => {
    const cells = windowCells('C', 'major', 0);
    const sel = { fromString: 3, toString: 5, fromFret: 0, toFret: 4 };
    const clipped = new Set([...cells].filter((k) => inSelection(sel, k)));
    const v = chordVoicing(standard, clipped, 'C', 'major');
    expect(v.length).toBeGreaterThan(0);
    expect(v.every((m) => m >= fretMidi(standard, 3, 0))).toBe(true);
    expect(cellMidis(standard, clipped).length).toBeLessThan(cellMidis(standard, cells).length);
  });
});

describe('capo (TICKET-041)', () => {
  const capo2: Tuning = { ...standard, capo: 2 };
  const capo5: Tuning = { ...standard, capo: 5 };
  /** The same open pitches as with a capo, but all 24 frets above them. */
  const raised = (by: number): Tuning => ({ strings: standard.strings.map((p) => pitchFromMidi(midiOf(p) + by)) });
  const scale = (root: string): Content => ({ kind: 'scale', root, scale: 'Major (Ionian)', degree: null });
  const draw = (tuning: Tuning, c: Content, mode: Display['mode'], from = win) =>
    board(tuning, from, c, noteMap(c, 'names'), { mode, octaves: 1, anchor: 0 }).cells;
  const fretOf = (key: string) => Number(key.split(':')[1]);
  const highest = (cells: Iterable<string>) => Math.max(...[...cells].map(fretOf));
  const search = (tuning: Tuning, root: string, type: string) =>
    chordVoicings(tuning, noteMap({ kind: 'chord', slots: [{ root, type }] }, 'names'), notePc(root), requiredTones(root, type));
  const listed = (boards: readonly Board[]) => boards.map((b) => ({ ...b, cells: [...b.cells] }));

  test('with capo 2 the first A major shape is the open G shape, and plays as A', () => {
    const { cells } = search(capo2, 'A', 'major')[0];
    expect([...cells]).toEqual(['0:3', '1:2', '2:0', '3:0', '4:0', '5:3']);
    const sounding = [45, 49, 52, 57, 61, 69];
    expect(cellMidis(capo2, cells)).toEqual(sounding);
    expect(chordVoicing(capo2, cells, 'A', 'major')).toEqual(sounding);
    expect(playedPitches(capo2, cells, notePc('A'), false)).toEqual(sounding);
    expect(playedPitches(capo2, cells, notePc('A'), true)).toEqual([45, 49, 52, 57]);
  });

  test.each([1, 2, 5, 11])('with capo %i the whole neck is that of a higher tuning, cut at the last fret', (capo) => {
    const cut = [...draw(raised(capo), scale('C'), 'whole')].filter((k) => fretOf(k) <= 24 - capo);
    expect([...draw({ ...standard, capo }, scale('C'), 'whole')]).toEqual(cut);
  });

  test('with capo 5 the window ends at fret 19', () => {
    const high = { startFret: 17, width: 5 };
    expect(highest(draw(capo5, scale('C'), 'position', high))).toBe(19);
    expect(highest(draw(standard, scale('C'), 'position', high))).toBe(21);
  });

  test('with capo 5 octave roots reach fret 19 and not 20', () => {
    const low = (t: Tuning, root: string, fret: number) => (list: typeof rootAnchors | typeof usableAnchors) =>
      list(t, scale(root), noteMap(scale(root), 'names'), 1).some((a) => a.string === 0 && a.fret === fret);
    for (const list of [rootAnchors, usableAnchors]) {
      expect(low(capo5, 'E', 19)(list)).toBe(true);
      expect(low(capo5, 'F', 20)(list)).toBe(false);
      // Only the capo rules it out: the same pitch on a full neck is offered.
      expect(low(raised(5), 'F', 20)(list)).toBe(true);
    }
  });

  test('with capo 5 no octave path goes above fret 19', () => {
    let top = 0;
    for (const root of ROOTS) {
      const c = scale(root);
      const dots = noteMap(c, 'names');
      for (const octaves of [1, 2, 3]) {
        usableAnchors(capo5, c, dots, octaves).forEach((_, anchor) => {
          const { cells } = board(capo5, win, c, dots, { mode: 'octaves', octaves, anchor });
          top = Math.max(top, highest(cells));
        });
      }
    }
    expect(top).toBe(19);
  });

  test('with capo 5 the voicings are those of a higher tuning, up to fret 19', () => {
    const shapes = search(capo5, 'C', 'major');
    expect(Math.max(...shapes.map((b) => highest(b.cells)))).toBeLessThanOrEqual(19);
    const full = search(raised(5), 'C', 'major');
    expect(full.length).toBeGreaterThan(shapes.length);
    expect(listed(shapes)).toEqual(listed(full.slice(0, shapes.length)));
  });

  test('a capo and the higher tuning do not share remembered voicings, whichever comes first', () => {
    const fresh = (tuning: Tuning, root: string) =>
      listed(findVoicings(tuning, noteMap({ kind: 'chord', slots: [{ root, type: 'min7' }] }, 'names'), notePc(root), requiredTones(root, 'min7')));
    // One chord per order, asked for nowhere else in these tunings; each has more shapes on the longer neck.
    for (const [root, order] of [['C', [capo2, raised(2)]], ['E', [raised(2), capo2]]] as const) {
      const [first, second] = order.map((t) => listed(search(t, root, 'min7')));
      expect(first).not.toEqual(second);
      expect([first, second]).toEqual(order.map((t) => fresh(t, root)));
    }
  });
});

describe.each(basses.map((t) => [t.name, t] as const))('%s (TICKET-043)', (_, tuning) => {
  const pcsOf = (cells: ReadonlySet<string>) => cellMidis(tuning, cells).map((m) => m % 12);
  const highestNote = Math.max(...tuning.strings.map((_, s) => fretMidi(tuning, s, 24)));

  test('position, octave and whole-neck views draw notes of the content only', () => {
    for (const root of ['C', 'E', 'F♯', 'B♭']) {
      const contents: [Content, number[]][] = [
        [{ kind: 'scale', root, scale: 'Major (Ionian)', degree: null }, SCALES['Major (Ionian)'].intervals],
        [{ kind: 'scale', root, scale: 'Diminished (half–whole)', degree: null }, SCALES['Diminished (half–whole)'].intervals],
        [{ kind: 'chord', slots: [{ root, type: 'min7' }] }, CHORDS.min7.intervals],
        [{ kind: 'arpeggio', root, chord: 'maj9' }, CHORDS.maj9.intervals],
      ];
      for (const [content, intervals] of contents) {
        const tones = intervals.map((i) => (notePc(root) + i) % 12);
        for (const mode of ['position', 'octaves', 'whole'] as const) {
          for (const startFret of [0, 7]) {
            const { cells } = board(tuning, { startFret, width: 5 }, content, noteMap(content, 'names'), { mode, octaves: 2, anchor: 0 });
            const label = `${root} ${content.kind}, ${mode} from fret ${startFret}`;
            expect(cells.size, label).toBeGreaterThan(0);
            expect(pcsOf(cells).filter((pc) => !tones.includes(pc)), label).toEqual([]);
          }
        }
      }
    }
  });

  test('an octave path is complete from every root offered, wherever the neck has room for it', () => {
    for (const root of ROOTS) {
      const contents: [Content, number[]][] = [
        [{ kind: 'scale', root, scale: 'Major (Ionian)', degree: null }, SCALES['Major (Ionian)'].intervals],
        [{ kind: 'arpeggio', root, chord: '7sus4' }, CHORDS['7sus4'].intervals],
      ];
      for (const [content, intervals] of contents) for (const octaves of [1, 2, 3]) {
        const label = `${root} ${content.kind}, ${octaves} oct`;
        const room = rootAnchors(tuning, content).some((a) => a.midi + 12 * octaves <= highestNote);
        // Only three octaves can be too much, and never on six strings.
        if (octaves < 3 || tuning.strings.length === 6) expect(room, label).toBe(true);
        if (!room) continue;
        const dots = noteMap(content, 'names');
        const anchors = usableAnchors(tuning, content, dots, octaves);
        expect(anchors.length, label).toBeGreaterThan(0);
        anchors.forEach((a, anchor) => {
          const { cells } = board(tuning, win, content, dots, { mode: 'octaves', octaves, anchor });
          const expected = Array.from({ length: 12 * octaves + 1 }, (_, n) => n)
            .filter((n) => intervals.some((i) => i % 12 === n % 12))
            .map((n) => a.midi + n);
          expect(cellMidis(tuning, cells), `${label}, root ${anchor}`).toEqual(expected);
        });
      }
    }
  });

  // Every pitch once: an enharmonic root has the same shapes.
  const roots = ROOTS.filter((r, i) => ROOTS.findIndex((x) => notePc(x) === notePc(r)) === i);
  test.each(Object.keys(CHORDS))('%s has a shape on every root, without a required tone only for 6/9 on four strings', (type) => {
    expect(roots).toHaveLength(12);
    for (const root of roots) {
      const shapes = voicingsOf(tuning, root, type);
      expect(shapes.length, root + type).toBeGreaterThan(0);
      const required = requiredTones(root, type);
      const tooMany = type === '6/9' && tuning.strings.length === 4;
      for (const { cells, omits } of shapes) {
        const pcs = pcsOf(cells);
        expect(required.every((pc) => pcs.includes(pc)), `${root}${type} ${[...cells]}`).toBe(!tooMany);
        const silent = chordNotes(root, type).filter((n) => !pcs.includes(n.pc)).map((n) => n.name);
        expect([...omits].sort(), `${root}${type} ${[...cells]}`).toEqual(silent.sort());
      }
    }
  });
});
