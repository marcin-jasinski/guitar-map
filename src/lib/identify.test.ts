import { describe, expect, test } from 'vitest';
import { defaultFrets, fitFrets, identifyChord, identifyFrets, type Match } from './identify';
import { CHORDS, CHORD_GROUPS, PRESET_TUNINGS, chordSymbol } from './theory';

const symbol = (m: Match) => chordSymbol(m.root, m.type, m.bass);
const symbols = (ms: Match[]) => ms.map(symbol);
const tuning = (name: string) => PRESET_TUNINGS.find((t) => t.name === name)!;
const standard = tuning('Standard');

const [C, E, F, G, Gs, A] = [60, 64, 65, 67, 68, 69];

/** Every set of pitch classes over a lowest C, as notes going up from it. */
const allSets = Array.from({ length: 2 ** 11 }, (_, bits) => [
  C,
  ...Array.from({ length: 11 }, (_, i) => i + 1)
    .filter((iv) => bits & (1 << (iv - 1)))
    .map((iv) => C + iv),
]);

test('the default frets are an open C on 6 strings, and all muted on any other count (TICKET-036)', () => {
  expect(defaultFrets(6)).toEqual([null, 3, 2, 0, 1, 0]);
  for (const n of [4, 5, 7, 8]) expect(defaultFrets(n)).toEqual(Array.from({ length: n }, () => null));
});

test('only the strings set above the last fret are muted (TICKET-041)', () => {
  expect(fitFrets([null, 3, 19, 20, 0, 24], 19)).toEqual([null, 3, 19, null, 0, null]);
});

describe('identifyFrets (TICKET-036)', () => {
  test.each([
    ['x-3-2-0-1-0', [null, 3, 2, 0, 1, 0], { root: 'C', type: 'major', omits: [] }],
    ['0-3-2-0-1-0', [0, 3, 2, 0, 1, 0], { root: 'C', type: 'major', bass: 4, omits: [] }],
    ['x-0-2-0-1-0', [null, 0, 2, 0, 1, 0], { root: 'A', type: 'min7', omits: [] }],
    ['3-x-3-4-x-x', [3, null, 3, 4, null, null], { root: 'G', type: 'dom7', omits: ['5'] }],
  ])('names %s in standard tuning', (_, frets, best) => {
    expect(identifyFrets(standard, frets)[0]).toStrictEqual(best);
  });

  test('names the same shape in DADGAD by its sounding notes', () => {
    const found = symbols(identifyFrets(tuning('DADGAD'), [null, 3, 2, 0, 1, 0]));
    expect(found[0]).toBe('C9');
    expect(found).not.toContain('C');
  });

  test('takes the lowest note by pitch, not by string, as the bass', () => {
    // C3 on the low E string, A2 on the open A string above it, E3 on the D string.
    const [best] = identifyFrets(standard, [8, 0, 2, null, null, null]);
    expect(best).toStrictEqual({ root: 'A', type: 'minor', omits: [] });
  });

  test('gives nothing for fewer than 3 different notes', () => {
    expect(identifyFrets(standard, [null, null, null, null, null, null])).toEqual([]);
    expect(identifyFrets(standard, [0, 2, 2, null, null, 0])).toEqual([]);
  });

  test('skips frets the tuning has no string for', () => {
    const bass = { strings: standard.strings.slice(0, 4) };
    expect(identifyFrets(bass, [0, 3, 2, 0, 1, 0])).toEqual(
      identifyFrets(bass, [0, 3, 2, 0]),
    );
    expect(symbols(identifyFrets(bass, [0, 3, 2, 0, 1, 0]))[0]).toBe('C/E');
  });
});

describe('identifyChord (TICKET-036)', () => {
  test('C E G A is C6, and also Am7/C', () => {
    const found = symbols(identifyChord([C, E, G, A]));
    expect(found[0]).toBe('C6');
    expect(found).toContain('Am7/C');
  });

  test('ties go by the declared picker order: Am7/E before C6/E', () => {
    expect(symbols(identifyChord([E, G, A, C + 12])).slice(0, 2)).toEqual(['Am7/E', 'C6/E']);
  });

  test('F below C E G is C over F', () => {
    expect(identifyChord([F - 12, C, E, G])).toContainEqual({
      root: 'C', type: 'major', bass: 5, omits: [],
    });
  });

  test('a lowest note that sounds again is not a foreign bass', () => {
    const cOverF = (midis: number[]) =>
      identifyChord(midis).some((m) => m.root === 'C' && m.type === 'major');
    expect(cOverF([F - 12, C, E, G])).toBe(true);
    expect(cOverF([F - 12, C, E, G, F])).toBe(false);
    expect(cOverF([F - 12, F - 12, C, E, G])).toBe(false);
  });

  test('symmetrical chords give each of their names once, root in the bass first', () => {
    const names = (midis: number[], type: string) =>
      identifyChord(midis).filter((m) => m.type === type).map((m) => m.root);
    expect(names([C, E, Gs], 'aug')).toEqual(['C', 'E', 'A♭']);
    expect(names([E, Gs, C + 12], 'aug')).toEqual(['E', 'C', 'A♭']);
    expect(names([C, C + 3, C + 6, C + 9], 'dim7')).toEqual(['C', 'E♭', 'F♯', 'A']);
  });

  test.each(CHORD_GROUPS.filter((g) => g.label !== 'Shell').flatMap((g) => g.types))(
    'finds %s from its full set of tones',
    (type) => {
      const midis = CHORDS[type].intervals.map((iv) => C + iv);
      expect(identifyChord(midis)).toContainEqual({ root: 'C', type, omits: [] });
    },
  );

  test('only a perfect 5th may be missing, and only from 4 tones or more', () => {
    expect(identifyChord([C, E])).toEqual([]);
    // C7♯5 and C7♭5 without their altered 5th read as C7 without its 5th.
    expect(identifyChord([C, E, C + 10])[0]).toEqual({ root: 'C', type: 'dom7', omits: ['5'] });
    expect(identifyChord([C, E, C + 10]).map((m) => m.type)).not.toContain('7♯5');
    expect(identifyChord([C, E, C + 10]).map((m) => m.type)).not.toContain('7♭5');
  });

  test('ranks exact, inversion, no 5th, no-5th inversion, foreign bass', () => {
    const rankOf = (m: Match) => {
      if (m.bass !== undefined && !CHORDS[m.type].intervals.includes(m.bass)) return 4;
      return (m.omits.length ? 2 : 0) + (m.bass === undefined ? 0 : 1);
    };
    const seen = new Set<number>();
    for (const midis of allSets) {
      const ranks = identifyChord(midis).map(rankOf);
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
      ranks.forEach((r) => seen.add(r));
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  test('within a rank, goes by the declared picker order of the types, then by root', () => {
    const types = CHORD_GROUPS.flatMap((g) => g.types);
    const roots = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    for (const midis of allSets.flatMap((set) => [set, set.map((m) => m + 7)])) {
      const found = identifyChord(midis);
      // The brief's rank: foreign bass last, else no 5th before inversion.
      const key = (m: Match) => {
        const foreign = m.bass !== undefined && !CHORDS[m.type].intervals.includes(m.bass);
        const rank = foreign ? 4 : (m.omits.length ? 2 : 0) + (m.bass === undefined ? 0 : 1);
        return rank * 10000 + types.indexOf(m.type) * 100 + roots.indexOf(m.root);
      };
      const keys = found.map(key);
      expect(keys).toEqual([...keys].sort((a, b) => a - b));
    }
  });

  test('never gives more than 6 matches, a duplicate or a shell', () => {
    for (const midis of allSets) {
      const found = identifyChord(midis);
      expect(found.length).toBeLessThanOrEqual(6);
      expect(new Set(symbols(found)).size).toBe(found.length);
      expect(found.filter((m) => CHORDS[m.type].group === 'Shell')).toEqual([]);
    }
  });

  test('input order and repeated notes do not matter', () => {
    const found = identifyChord([C, E, G, A]);
    expect(identifyChord([A, G, C, E])).toEqual(found);
    expect(identifyChord([C, C, E, G, A, E + 12, C + 24])).toEqual(found);
  });

  test('no notes, no names', () => {
    expect(identifyChord([])).toEqual([]);
  });
});
