import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  SOFT_CAP,
  addFavorite,
  capWarning,
  collectTuning,
  describeContent,
  describeShape,
  describeView,
  favoriteName,
  isLefty,
  loadSession,
  parseSnapshot,
  saveSession,
  setLefty,
  store,
  type ChordSlot,
  type Content,
  type Snapshot,
} from './store.svelte';
import { PRESET_TUNINGS, SPELLED_ROOTS, type Tuning } from './theory';
import { PROG_CAP, type Chord } from './progression';

/**
 * A `$state` tuning reaches the store as a proxy, and `structuredClone` refuses
 * to clone one. This stands in for that without needing a component.
 */
const reactive = (t: Tuning): Tuning => ({ name: t.name, strings: new Proxy(t.strings, {}) });

const custom = (name?: string): Tuning => ({
  name,
  strings: [
    { note: 'C', octave: 2 },
    { note: 'G', octave: 2 },
    { note: 'C', octave: 3 },
    { note: 'F', octave: 3 },
    { note: 'A', octave: 3 },
    { note: 'D', octave: 4 },
  ],
});

beforeEach(() => {
  store.customTunings.length = 0;
  store.favorites.length = 0;
  delete store.settings;
});

test('a tuning held in reactive state can be saved', () => {
  expect(collectTuning(reactive(custom('Nashville-ish')))).toBe(true);
  expect(store.customTunings.map((t) => t.name)).toContain('Nashville-ish');
});

test('what lands in the store is plain data, not a live reference', () => {
  const live = custom('Snapshot me');
  collectTuning(reactive(live));
  live.strings[0].note = 'B';
  expect(store.customTunings[0].strings[0].note).toBe('C');
  expect(() => structuredClone(store.customTunings[0])).not.toThrow();
});

test('an unnamed tuning is stored under its auto-label', () => {
  collectTuning(reactive(custom()));
  expect(store.customTunings[0].name).toBe('C G C F A D');
});

test('saving the same strings again renames rather than duplicating', () => {
  collectTuning(custom('First go'));
  collectTuning(custom('Better name'));
  expect(store.customTunings).toHaveLength(1);
  expect(store.customTunings[0].name).toBe('Better name');
});

test('a built-in preset is reported rather than silently duplicated', () => {
  expect(collectTuning({ ...PRESET_TUNINGS[0], name: 'My standard' })).toBe(false);
  expect(store.customTunings).toHaveLength(0);
});

test('saving a favorite also collects its tuning, proxied or not', () => {
  const snapshot = {
    tuning: reactive(custom('From a favorite')),
    content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null } as const,
    window: { startFret: 5, width: 5 },
    labelMode: 'names' as const,
  };
  addFavorite(snapshot);
  expect(store.favorites[0].name).toContain('From a favorite');
  expect(store.customTunings.map((t) => t.name)).toContain('From a favorite');
  expect(() => structuredClone(store.favorites[0])).not.toThrow();
});

test('a progression favorite names without a fret range and omits window/labelMode', () => {
  const chords: Chord[] = [
    { degree: 1, quality: 'major' },
    { degree: 4, quality: 'minor' },
    { degree: 5, quality: 'dom7', of: { degree: 5 } },
    { degree: 5, quality: 'dom7' },
    { degree: 1, quality: 'major' }, // fifth chord → truncated with …
  ];
  const snapshot = {
    tuning: { ...PRESET_TUNINGS[0] },
    content: { kind: 'progression', key: { root: 'C', tonality: 'major' }, chords, step: 0 } as const,
  };
  addFavorite(snapshot);
  const fav = store.favorites[0];
  expect(fav.name).toBe('C major · I – iv – V7/V – V7 … — Standard');
  expect(fav.name).not.toContain('frets');
  expect(fav.window).toBeUndefined();
  expect(fav.labelMode).toBeUndefined();
  // The store never leaves version 1, so old favorites still load.
  expect(store.version).toBe(1);
});

test('favoriteName still adds the fret range for a windowed content kind', () => {
  const name = favoriteName({
    tuning: PRESET_TUNINGS[0],
    content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null },
    window: { startFret: 5, width: 5 },
    labelMode: 'names',
  });
  expect(name).toContain('frets 5–9');
});

describe('the name of an Identify view (TICKET-036)', () => {
  const X = null;
  const preset = (name: string) => PRESET_TUNINGS.find((t) => t.name === name)!;
  const view = (frets: (number | null)[], tuning = preset('Standard')): Snapshot => ({
    tuning,
    content: { kind: 'identify', frets },
  });

  test('its content alone is its frets, also when a chord name fits', () => {
    expect(describeContent(view([X, 3, 2, 0, 1, 0]).content)).toBe('x-3-2-0-1-0');
  });

  test('a favorite puts the best chord name in front, never a fret range', () => {
    const c = view([X, 3, 2, 0, 1, 0]);
    expect(favoriteName(c)).toBe('C (x-3-2-0-1-0) — Standard');
    // A link made by hand can carry a window all the same.
    expect(favoriteName({ ...c, window: { startFret: 5, width: 5 } })).toBe('C (x-3-2-0-1-0) — Standard');
    expect(favoriteName(view([0, 3, 2, 0, 1, 0]))).toMatch(/^C\/E \(/);
    // The missing 5th is said on the tab only.
    expect(favoriteName(view([3, X, 3, 4, X, X]))).toBe('G7 (3-x-3-4-x-x) — Standard');
  });

  test('the chord follows the tuning', () => {
    expect(favoriteName(view([X, 3, 2, 0, 1, 0], preset('DADGAD')))).toMatch(/^C9 \(/);
  });

  test.each([
    ['no match', [1, 10, 4, X, 6, X], '1-10-4-x-6-x — Standard'],
    ['too few notes', [X, 3, X, 0, X, X], 'x-3-x-0-x-x — Standard'],
    ['all muted', [X, X, X, X, X, X], 'x-x-x-x-x-x — Standard'],
  ])('%s leaves the frets alone', (_, frets, name) => {
    expect(favoriteName(view(frets))).toBe(name);
  });

  test('more frets than strings do not throw', () => {
    const bass: Tuning = { name: 'Bass', strings: preset('Standard').strings.slice(0, 4) };
    expect(() => favoriteName(view([X, 3, 2, 0, 1, 0], bass))).not.toThrow();
  });

  test('every other view is described by its content alone', () => {
    for (const { content, tuning } of [scaleView(), arpeggioView(), chordView(), progressionView(FULL_CHORD)]) {
      expect(describeView(content, tuning)).toBe(describeContent(content));
    }
  });
});

// ---- parseSnapshot (TICKET-032 §3) ---------------------------------------------

const STANDARD = PRESET_TUNINGS[0];
const SEVEN = PRESET_TUNINGS[7];
const VIEW = {
  window: { startFret: 5, width: 5 },
  labelMode: 'degrees',
  display: { mode: 'octaves', octaves: 2, anchor: 1 },
} as const;

const scaleView = (): Snapshot => ({
  tuning: STANDARD,
  content: { kind: 'scale', root: 'E♭', scale: 'Dorian', degree: 2 },
  ...VIEW,
});
const arpeggioView = (): Snapshot => ({
  tuning: SEVEN,
  content: { kind: 'arpeggio', root: 'F♯', chord: 'm7♭5' },
  ...VIEW,
});
const chordView = (...slots: ChordSlot[]): Snapshot => ({
  tuning: STANDARD,
  content: { kind: 'chord', slots: slots.length ? slots : [{ root: 'C', type: 'major', bass: 4 }] },
  ...VIEW,
});
const progressionView = (...chords: Chord[]): Snapshot => ({
  tuning: SEVEN,
  content: { kind: 'progression', key: { root: 'A', tonality: 'minor' }, chords, step: 0 },
});
const timedView = (): Snapshot => ({
  tuning: STANDARD,
  content: {
    kind: 'progression',
    key: { root: 'A', tonality: 'minor' },
    chords: [{ degree: 1, quality: 'minor', beats: 8 }, { degree: 5, quality: 'dom7' }],
    step: 0,
    bpm: 72,
    beatsPerBar: 3,
  },
});
const identifyView = (): Snapshot => ({
  tuning: STANDARD,
  content: { kind: 'identify', frets: [null, 3, 2, 0, 1, 24] },
});
const FULL_CHORD: Chord = {
  degree: 5,
  alter: -1,
  quality: 'dom7',
  of: { degree: 2, alter: 1 },
  pin: [null, 0, 24, 3, 3, 3], // six entries on seven strings: stale, but kept (§5)
};

/** A deep JSON copy of `view` with the field at `path` replaced. */
function broken(view: Snapshot, path: string, value: unknown): unknown {
  const copy = JSON.parse(JSON.stringify(view));
  const keys = path.split('.');
  const last = keys.pop()!;
  keys.reduce((o, k) => o[k], copy)[last] = value;
  return copy;
}

const objectsIn = (v: unknown): object[] =>
  typeof v === 'object' && v !== null ? [v, ...Object.values(v).flatMap(objectsIn)] : [];

test.each<[string, Snapshot]>([
  ['scale', scaleView()],
  ['scale without a degree', { ...scaleView(), content: { kind: 'scale', root: 'C', scale: 'Minor blues', degree: null } }],
  ['scale with 7ths', { ...scaleView(), content: { kind: 'scale', root: 'C', scale: 'Dorian', degree: 5, sevenths: true } }],
  ['scale with 7ths off', { ...scaleView(), content: { kind: 'scale', root: 'C', scale: 'Dorian', degree: 5, sevenths: false } }],
  ['arpeggio', arpeggioView()],
  ['chord', chordView()],
  ['chord overlay', chordView({ root: 'C', type: 'major' }, { root: 'G', type: '6' }, { root: 'B♭', type: 'sus4', bass: 0 })],
  ['chords on spelled roots', chordView({ root: 'C♭', type: 'major' }, { root: 'E𝄫', type: 'minor' }, { root: 'F♯♯♯', type: 'dim' })],
  ['lone chord on a spelled root', chordView({ root: 'E𝄫', type: 'major' })],
  ['progression with a stale pin', progressionView({ degree: 1, quality: 'minor' }, FULL_CHORD)],
  ['empty progression', progressionView()],
  ['progression with tempo, meter and a chord length', timedView()],
  ['progression at the cap', progressionView(...Array.from({ length: PROG_CAP }, () => FULL_CHORD))],
  ['identify', identifyView()],
  ['identify, all muted on seven strings', { tuning: SEVEN, content: { kind: 'identify', frets: Array(7).fill(null) } }],
  ['unnamed tuning', { ...scaleView(), tuning: { strings: STANDARD.strings } }],
  ['four strings', { ...scaleView(), tuning: { strings: STANDARD.strings.slice(0, 4) } }],
  ['eight strings', { ...scaleView(), tuning: { strings: [{ note: 'F♯', octave: 0 }, ...SEVEN.strings] } }],
  ['window at the end of the neck', { ...scaleView(), window: { startFret: 19, width: 6 } }],
  ['no window, label mode or display', { tuning: STANDARD, content: scaleView().content }],
])('parseSnapshot round-trips: %s', (_, view) => {
  expect(parseSnapshot(view)).toStrictEqual(view);
  expect(parseSnapshot(JSON.parse(JSON.stringify(view)))).toStrictEqual(view);
});

test.each([
  [null], [undefined], [42], ['snapshot'], [true], [[]], [{}], [[scaleView()]],
  [{ tuning: STANDARD }], [{ content: scaleView().content }],
])('parseSnapshot returns null for garbage: %j', (raw) => {
  expect(parseSnapshot(raw)).toBeNull();
});

const strings = (n: number) => Array.from({ length: n }, () => ({ note: 'E', octave: 2 }));
const pinOf = (fret: unknown) => [0, 0, 0, 0, 0, fret];

test.each<[Snapshot, string, unknown[]]>([
  [scaleView(), 'tuning', [null, 'Standard', []]],
  [scaleView(), 'tuning.name', [null, 7]],
  [scaleView(), 'tuning.strings', [null, 'EADGBE', {}, strings(3), strings(9)]],
  [scaleView(), 'tuning.strings.0', [null, 'E2', {}]],
  [scaleView(), 'tuning.strings.0.note', ['H', 'C♭', 'E𝄫', 4, null]],
  [scaleView(), 'tuning.strings.0.octave', [-1, 9, 2.5, '2', null]],
  [scaleView(), 'content', [null, 'scale', []]],
  [scaleView(), 'content.kind', ['riff', 'constructor', null]],
  [scaleView(), 'content.root', ['H', 'C♭', '', 0, null]],
  [scaleView(), 'content.scale', ['Klingon', 'constructor', 'toString', '__proto__', ['Dorian'], null]],
  [scaleView(), 'content.degree', [undefined, 0, 8, 1.5, '2']],
  [scaleView(), 'content.sevenths', [null, 0, 1, 'true', {}]],
  [arpeggioView(), 'content.root', ['H', 'C♭', null]],
  [arpeggioView(), 'content.chord', ['power', 'constructor', 'toString', ['major'], null]],
  [chordView(), 'content.slots', [null, {}, [], Array(4).fill({ root: 'C', type: 'major' })]],
  [chordView(), 'content.slots.0', [null, 'C', {}]],
  [chordView(), 'content.slots.0.root', ['H', 'C#', '', 'C♯♯', 'C♯♭', 'C' + '♭'.repeat(7), 'C' + '♯'.repeat(7), 0, ['C'], null]],
  [chordView(), 'content.slots.0.type', ['power', 'constructor', 'toString', null]],
  [chordView(), 'content.slots.0.bass', [-1, 12, 1.5, '4', null]],
  [chordView({ root: 'C', type: 'major' }, { root: 'G', type: 'major' }), 'content.slots.1.root', ['H', 'C♯♯']],
  [progressionView(FULL_CHORD), 'content.key', [null, 'A']],
  [progressionView(FULL_CHORD), 'content.key.root', ['H', 'C♭', null]],
  [progressionView(FULL_CHORD), 'content.key.tonality', ['dorian', 'constructor', null]],
  [progressionView(FULL_CHORD), 'content.chords', [null, {}, Array(PROG_CAP + 1).fill(FULL_CHORD)]],
  [progressionView(FULL_CHORD), 'content.step', [-1, 1, 0.5, '0', null, undefined]],
  [progressionView(), 'content.step', [-1, 1, null]],
  [progressionView(FULL_CHORD), 'content.chords.0', [null, 'V7', {}]],
  [progressionView(FULL_CHORD), 'content.chords.0.degree', [0, 8, 1.5, '5', null]],
  [progressionView(FULL_CHORD), 'content.chords.0.alter', [0, 2, '1', null]],
  [progressionView(FULL_CHORD), 'content.chords.0.quality', ['power', 'constructor', 'toString', null]],
  [progressionView(FULL_CHORD), 'content.chords.0.of', [null, 5, {}, { degree: 8 }, { degree: 5, alter: 0 }]],
  [
    progressionView(FULL_CHORD),
    'content.chords.0.pin',
    [null, {}, [0, 0, 0], Array(9).fill(0), pinOf(-1), pinOf(25), pinOf(1.5), pinOf('3'), pinOf(undefined)],
  ],
  [
    identifyView(),
    'content.frets',
    [undefined, null, {}, 'x32010', [], Array(5).fill(0), Array(7).fill(0), pinOf(-1), pinOf(25), pinOf(1.5), pinOf('3'), pinOf(undefined)],
  ],
  // The frets fit the tuning they were made for, and no other string count.
  [identifyView(), 'tuning.strings', [strings(5), strings(7)]],
  [timedView(), 'content.bpm', [39, 241, 99.5, '100', null]],
  [timedView(), 'content.beatsPerBar', [0, 1, 5, 7, '4', null]],
  [timedView(), 'content.chords.0.beats', [0, 17, 1.5, '4', null]],
  [scaleView(), 'window', [null, 5, {}, []]],
  [scaleView(), 'window.width', [3, 7, 4.5, '5', null]],
  [scaleView(), 'window.startFret', [-1, 21, 5.5, NaN, '5', null]],
  [scaleView(), 'labelMode', ['fingers', 'constructor', 0, null]],
  [scaleView(), 'display', [null, 'whole', {}]],
  [scaleView(), 'display.mode', ['half', 'constructor', null]],
  [scaleView(), 'display.octaves', [0, 4, 1.5, '2', null]],
  [scaleView(), 'display.anchor', [-1, 0.5, Infinity, '1', null]],
])('parseSnapshot rejects a bad field (case %#)', (view, path, values) => {
  // The view is valid before the one field breaks, so the field is what fails.
  expect(parseSnapshot(view)).not.toBeNull();
  for (const value of values) {
    expect(parseSnapshot(broken(view, path, value)), `${path} = ${JSON.stringify(value)}`).toBeNull();
  }
});

test('parseSnapshot reads an undefined optional field as absent', () => {
  const chord = { degree: 1, quality: 'minor', alter: undefined, of: undefined, pin: undefined, beats: undefined };
  const absent = { window: undefined, labelMode: undefined, display: undefined };
  const tuning = { name: undefined, strings: STANDARD.strings };
  const untimed = { bpm: undefined, beatsPerBar: undefined };
  expect(parseSnapshot({ ...progressionView(), ...absent, tuning, content: { ...progressionView().content, ...untimed, chords: [chord] } }))
    .toStrictEqual({ tuning: { strings: STANDARD.strings }, content: progressionView({ degree: 1, quality: 'minor' }).content });
  expect(parseSnapshot({ ...scaleView(), content: { ...scaleView().content, sevenths: undefined } })).toStrictEqual(scaleView());
  expect(parseSnapshot(chordView({ root: 'C', type: 'major', bass: undefined })))
    .toStrictEqual(chordView({ root: 'C', type: 'major' }));
});

test('parseSnapshot drops unknown fields at every level', () => {
  for (const view of [scaleView(), arpeggioView(), chordView(), progressionView(FULL_CHORD), identifyView()]) {
    const noisy = JSON.parse(JSON.stringify(view));
    for (const o of objectsIn(noisy)) if (!Array.isArray(o)) Object.assign(o, { extra: { id: 1 } });
    expect(parseSnapshot(noisy)).toStrictEqual(view);
  }
});

test('a parsed snapshot shares no object with its input', () => {
  for (const view of [scaleView(), arpeggioView(), chordView(), progressionView(FULL_CHORD), identifyView()]) {
    const input = new Set(objectsIn(view));
    expect(objectsIn(parseSnapshot(view)).filter((o) => input.has(o))).toEqual([]);
  }
});

test.each<[Snapshot, string, unknown[]]>([
  [scaleView(), 'tuning.name', ['']],
  [scaleView(), 'tuning.strings.0.octave', [0, 8]],
  [scaleView(), 'content.degree', [1, 7]],
  [chordView(), 'content.slots.0.bass', [0, 11]],
  [progressionView(FULL_CHORD), 'content.key.tonality', ['major', 'minor']],
  [progressionView(FULL_CHORD), 'content.chords.0.degree', [1, 7]],
  [progressionView(FULL_CHORD), 'content.chords.0.alter', [-1, 1]],
  [progressionView(FULL_CHORD, FULL_CHORD), 'content.step', [1]],
  [progressionView(FULL_CHORD), 'content.chords.0.pin', [[0, 0, 0, 0], Array(8).fill(24), Array(6).fill(null)]],
  [timedView(), 'content.bpm', [40, 240]],
  [timedView(), 'content.beatsPerBar', [2, 3, 4, 6]],
  [timedView(), 'content.chords.0.beats', [1, 16]],
  [scaleView(), 'window.width', [4, 6]],
  [scaleView(), 'window.startFret', [0, 20]],
  [scaleView(), 'labelMode', ['names', 'degrees', 'intervals']],
  [scaleView(), 'display.mode', ['position', 'octaves', 'whole']],
  [scaleView(), 'display.octaves', [1, 3]],
  [scaleView(), 'display.anchor', [0, 99]],
])('parseSnapshot accepts a value at the limit (case %#)', (view, path, values) => {
  for (const value of values) {
    const input = broken(view, path, value);
    expect(parseSnapshot(input), `${path} = ${JSON.stringify(value)}`).toStrictEqual(input);
  }
});

test('parseSnapshot keeps every spelled root in a chord slot', () => {
  for (const root of SPELLED_ROOTS) {
    const view = chordView({ root, type: 'major' });
    expect(parseSnapshot(view), root).toStrictEqual(view);
  }
});

// ---- the capo (TICKET-041) -----------------------------------------------------

const withCapo = (view: Snapshot, capo: number): Snapshot => ({ ...view, tuning: { ...view.tuning, capo } });

test('parseSnapshot gives back each capo from 1 to 11', () => {
  for (let capo = 1; capo <= 11; capo++) {
    const view = withCapo(scaleView(), capo);
    expect(parseSnapshot(view), `capo ${capo}`).toStrictEqual(view);
  }
});

test('parseSnapshot reads an undefined capo as absent', () => {
  expect(parseSnapshot({ ...scaleView(), tuning: { ...STANDARD, capo: undefined } })).toStrictEqual(scaleView());
});

test.each([[0], [12], [-1], [1.5], ['2'], [null], [true]])('parseSnapshot refuses the capo %j', (capo) => {
  expect(parseSnapshot(broken(scaleView(), 'tuning.capo', capo))).toBeNull();
});

test('with capo 5 a window may reach fret 19 and not 20', () => {
  const view = (startFret: number) => withCapo({ ...scaleView(), window: { startFret, width: 5 } }, 5);
  expect(parseSnapshot(view(15))).toStrictEqual(view(15));
  expect(parseSnapshot(view(16))).toBeNull();
});

test('with capo 5 an Identify fret may be 19 and not 20', () => {
  const view = (fret: number) =>
    withCapo({ tuning: STANDARD, content: { kind: 'identify', frets: [null, 3, 2, 0, 1, fret] } }, 5);
  expect(parseSnapshot(view(19))).toStrictEqual(view(19));
  expect(parseSnapshot(view(20))).toBeNull();
});

test('with capo 5 a pin beyond the neck is kept', () => {
  const view = withCapo(progressionView({ ...FULL_CHORD, pin: [null, null, null, null, 22, 22, 22] }), 5);
  expect(parseSnapshot(view)).toStrictEqual(view);
});

test('a favorite keeps its capo, and a preset with a capo is not collected', () => {
  addFavorite(withCapo(scaleView(), 2));
  expect(store.favorites[0].tuning).toStrictEqual({ ...STANDARD, capo: 2 });
  expect(store.customTunings).toHaveLength(0);
});

test('new strings are collected once and without the capo, whatever capo they were saved with', () => {
  for (const capo of [2, 5]) addFavorite(withCapo({ ...scaleView(), tuning: custom('Mine') }, capo));
  addFavorite({ ...scaleView(), tuning: custom('Mine') });
  expect(store.favorites.map((f) => f.tuning.capo)).toEqual([2, 5, undefined]);
  expect(store.customTunings).toStrictEqual([custom('Mine')]);
});

test('collectTuning says a preset with a capo is a preset, and renames saved strings without keeping the capo', () => {
  expect(collectTuning({ ...STANDARD, capo: 3 })).toBe(false);
  expect(store.customTunings).toHaveLength(0);
  collectTuning(custom('Mine'));
  collectTuning({ ...custom('Renamed'), capo: 4 });
  expect(store.customTunings).toStrictEqual([custom('Renamed')]);
});

test('a favorite name has the capo between the tuning and the frets', () => {
  const view: Snapshot = { ...scaleView(), content: { kind: 'chord', slots: [{ root: 'A', type: 'major' }] } };
  expect(favoriteName(withCapo(view, 2))).toBe('A — Standard — capo 2 — frets 7–11');
  expect(favoriteName(view)).toBe('A — Standard — frets 5–9');
  const shape: Snapshot = { tuning: { ...STANDARD, capo: 2 }, content: { kind: 'identify', frets: [null, 3, 2, 0, 1, 0] } };
  expect(favoriteName(shape)).toBe('D (x-5-4-2-3-2) — Standard — capo 2');
  expect(favoriteName(withCapo(progressionView(), 2))).toBe('A minor — 7-string standard — capo 2');
});

const chords = (...slots: ChordSlot[]): Content => ({ kind: 'chord', slots });
const A: ChordSlot = { root: 'A', type: 'major' };

/** Content, its heading without a capo, and what capo 2 adds. */
const headings: [Content, string, string][] = [
  [chords(A), 'A', ' · G shape, capo 2'],
  [chords({ root: 'A', type: 'min7' }), 'Am7', ' · Gm7 shape, capo 2'],
  [chords({ ...A, bass: 4 }), 'A/C♯', ' · G/B shape, capo 2'],
  [chords(A, { root: 'E', type: 'major' }), 'A + E', ' · G + D shapes, capo 2'],
  [chords({ ...A, bass: 4 }, { root: 'E', type: 'major' }), 'A + E', ' · G + D shapes, capo 2'],
  [{ kind: 'scale', root: 'A', scale: 'Major (Ionian)', degree: null }, 'A Major (Ionian)', ' · G shape, capo 2'],
  [{ kind: 'arpeggio', root: 'A', chord: 'maj7' }, 'Amaj7 arpeggio', ' · Gmaj7 shape, capo 2'],
];

test.each(headings)('%j is headed "%s", and with capo 2 also "%s"', (content, heading, shape) => {
  expect(describeContent(content)).toBe(heading);
  expect(describeShape(content, 2)).toBe(shape);
  expect(describeShape(content)).toBe('');
  expect(favoriteName(withCapo({ ...scaleView(), content }, 2))).not.toContain('shape');
  expect(describeView(content, { ...STANDARD, capo: 2 })).toBe(heading);
});

test('C with capo 1 is a B shape', () => {
  expect(describeShape(chords({ root: 'C', type: 'major' }), 1)).toBe(' · B shape, capo 1');
});

test('a progression and an Identify view have no shape name', () => {
  expect(describeShape(progressionView().content, 2)).toBe('');
  expect(describeShape({ kind: 'identify', frets: [null, 3, 2, 0, 1, 0] }, 2)).toBe('');
});

test('the session brings a capo back', () => {
  fakeStorage();
  saveSession(withCapo(scaleView(), 2));
  expect(loadSession()).toStrictEqual(withCapo(scaleView(), 2));
});

// ---- the session (TICKET-032 §3) -----------------------------------------------

const SESSION_KEY = 'guitar-map/session';

/** A working in-memory `localStorage`, holding `entries` to begin with. */
function fakeStorage(entries: Record<string, string> = {}) {
  const items = new Map(Object.entries(entries));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  });
  return items;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a saved session loads back as the same view, for every content kind', () => {
  fakeStorage();
  for (const view of [scaleView(), arpeggioView(), chordView(), progressionView(FULL_CHORD), timedView(), identifyView()]) {
    saveSession(view);
    expect(loadSession()).toStrictEqual(view);
  }
});

test('the session is written under its own key and leaves the store alone', () => {
  const v1 = JSON.stringify({ version: 1, favorites: [], customTunings: [] });
  const items = fakeStorage({ 'guitar-map/v1': v1 });
  saveSession(scaleView());
  expect([...items.keys()]).toEqual(['guitar-map/v1', SESSION_KEY]);
  expect(items.get('guitar-map/v1')).toBe(v1);
});

test.each([
  ['nothing stored', {}],
  ['an empty string', { [SESSION_KEY]: '' }],
  ['text that is not JSON', { [SESSION_KEY]: '{"tuning":' }],
  ['JSON that is not a view', { [SESSION_KEY]: '{"version":1}' }],
  ['a view with a bad field', { [SESSION_KEY]: JSON.stringify(broken(scaleView(), 'content.scale', 'Klingon')) }],
])('loadSession returns null for %s', (_, entries) => {
  fakeStorage(entries);
  expect(loadSession()).toBeNull();
});

test('a missing localStorage neither loads, saves nor throws', () => {
  vi.stubGlobal('localStorage', undefined);
  expect(loadSession()).toBeNull();
  expect(() => saveSession(scaleView())).not.toThrow();
});

test('a localStorage that throws neither loads, saves nor throws on', () => {
  const denied = vi.fn(() => {
    throw new Error('denied');
  });
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied });
  expect(loadSession()).toBeNull();
  expect(() => saveSession(scaleView())).not.toThrow();
  expect(denied).toHaveBeenCalledTimes(2);
});

// ---- the player's settings (TICKET-040) ----------------------------------------

/** The store as a page starting with this saved data would load it. */
async function startWith(saved?: object) {
  fakeStorage(saved && { 'guitar-map/v1': JSON.stringify(saved) });
  vi.resetModules();
  return import('./store.svelte');
}

test('data saved without settings loads as before, right-handed, and gains no settings', async () => {
  const saved = { version: 1, favorites: [{ id: 'a', name: 'A', ...scaleView() }], customTunings: [custom('Mine')] };
  const old = await startWith(saved);
  expect(old.store).toStrictEqual(saved);
  expect(old.isLefty()).toBe(false);

  const fresh = await startWith();
  expect(fresh.store).toStrictEqual({ version: 1, favorites: [], customTunings: [] });
  expect(fresh.isLefty()).toBe(false);
});

test.each<[unknown, boolean]>([
  [{ lefty: true }, true],
  [{ lefty: false }, false],
  [{ lefty: 'false' }, false],
  [{ lefty: 1 }, false],
  [{}, false],
  [null, false],
  ['lefty', false],
])('stored settings %j are left-handed: %s', async (settings, lefty) => {
  const { isLefty } = await startWith({ version: 1, favorites: [], customTunings: [], settings });
  expect(isLefty()).toBe(lefty);
});

test('the setting is kept beside the favorites, never in one', () => {
  setLefty(true);
  addFavorite(scaleView());
  expect(isLefty()).toBe(true);
  expect(store.settings).toEqual({ lefty: true });
  expect(JSON.stringify(store.favorites)).not.toContain('lefty');
  setLefty(false);
  expect(isLefty()).toBe(false);
});

// ---- the soft cap (§8, TICKET-045) ---------------------------------------------

test('only more favorites than the soft cap give the warning, and saving gives the same one', () => {
  expect(capWarning(SOFT_CAP)).toBeNull();
  const text = 'You have 51 favorites — over the 50 suggested. Consider deleting a few.';
  expect(capWarning(SOFT_CAP + 1)).toBe(text);

  const snapshot: Snapshot = {
    tuning: PRESET_TUNINGS[0],
    content: { kind: 'arpeggio', root: 'C', chord: 'major' },
  };
  for (let i = 0; i < SOFT_CAP; i++) expect(addFavorite(snapshot)).toBeNull();
  expect(addFavorite(snapshot)).toBe(text);
  expect(store.favorites).toHaveLength(SOFT_CAP + 1);
});
