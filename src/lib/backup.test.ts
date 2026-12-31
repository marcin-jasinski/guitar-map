import { expect, test, vi } from 'vitest';
import { backupFileName, backupText, importReport, mergeBackup, parseBackup, type Backup } from './backup';
import type { Content, Favorite, Snapshot, Store } from './store.svelte';
import { PRESET_TUNINGS, type Tuning } from './theory';

const STANDARD = PRESET_TUNINGS[0];
const VIEW = {
  window: { startFret: 5, width: 5 },
  labelMode: 'degrees',
  display: { mode: 'octaves', octaves: 2, anchor: 1 },
} as const;

/** A tuning no preset has; each `octave` gives different strings. */
const custom = (name?: string, octave = 2): Tuning => ({
  ...(name !== undefined && { name }),
  strings: [
    { note: 'C', octave },
    { note: 'G', octave: 2 },
    { note: 'C', octave: 3 },
    { note: 'F', octave: 3 },
    { note: 'A', octave: 3 },
    { note: 'D', octave: 4 },
  ],
});

/** Favorites with the same `root` have the same view. */
const fav = (id: string, root: string, over: Partial<Favorite> = {}): Favorite => ({
  id,
  name: `${id} in ${root}`,
  tuning: STANDARD,
  content: { kind: 'scale', root, scale: 'Dorian', degree: null },
  ...VIEW,
  ...over,
});

const storeOf = (favorites: Favorite[], customTunings: Tuning[] = []): Store => ({ version: 1, favorites, customTunings });

/** The backup in a file of these lists, valid or not. */
function read(favorites: unknown[], customTunings: unknown[] = []): Backup {
  const backup = parseBackup(JSON.stringify({ app: 'guitar-map', version: 1, favorites, customTunings }));
  if (!backup) throw new Error('the backup was refused');
  return backup;
}

/** The same file merged into the store, then again into the result. */
function mergeTwice(store: Store, backup: Backup) {
  const first = mergeBackup(store, backup);
  return { first, second: mergeBackup(storeOf(first.favorites, first.customTunings), backup) };
}

const view = ({ id: _id, name: _name, ...snapshot }: Favorite): Snapshot => snapshot;
const ids = (favorites: Favorite[]) => favorites.map((f) => f.id);
const expectUniqueIds = (favorites: Favorite[]) => expect(new Set(ids(favorites)).size).toBe(favorites.length);

const CONTENTS: Content[] = [
  { kind: 'scale', root: 'E♭', scale: 'Natural minor (Aeolian)', degree: 2 },
  { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: 5, sevenths: true },
  { kind: 'arpeggio', root: 'F♯', chord: 'm7♭5' },
  { kind: 'chord', slots: [{ root: 'C', type: 'major', bass: 4 }] },
  { kind: 'chord', slots: [{ root: 'C♭', type: 'major' }, { root: 'E𝄫', type: 'm7♭5' }] },
];
const FULL_STORE = storeOf(
  [
    ...CONTENTS.map((content, i) => fav(`f${i}`, 'C', { content, tuning: i ? STANDARD : custom('Mine') })),
    {
      id: 'progression',
      name: 'Two chords',
      tuning: STANDARD,
      content: {
        kind: 'progression',
        key: { root: 'B♭', tonality: 'minor' },
        chords: [
          { degree: 5, quality: 'dom7', of: { degree: 5, alter: -1 }, pin: [null, 3, 2, 0, 1, 0] },
          { degree: 1, quality: 'minor' },
        ],
        step: 1,
      },
    },
    {
      id: 'timed',
      name: 'Slow waltz',
      tuning: STANDARD,
      content: {
        kind: 'progression',
        key: { root: 'C', tonality: 'major' },
        chords: [{ degree: 1, quality: 'major', beats: 6 }, { degree: 5, quality: 'dom7' }],
        step: 0,
        bpm: 72,
        beatsPerBar: 3,
      },
    },
  ],
  [custom('Mine'), custom('Lower', 1)],
);

// ---- the file ------------------------------------------------------------------

test('export then import into an empty store gives identical favorites and tunings', () => {
  const backup = parseBackup(backupText(FULL_STORE))!;
  expect(backup.skipped).toBe(0);
  const merged = mergeBackup(storeOf([]), backup);
  expect(merged).toStrictEqual({
    favorites: FULL_STORE.favorites,
    customTunings: FULL_STORE.customTunings,
    added: { favorites: 7, customTunings: 2 },
    already: 0,
  });
});

test('the file holds the app, the version and the two lists only', () => {
  const store: Store = { ...FULL_STORE, settings: { lefty: true } };
  expect(JSON.parse(backupText(store))).toStrictEqual({
    app: 'guitar-map',
    version: 1,
    favorites: FULL_STORE.favorites,
    customTunings: FULL_STORE.customTunings,
  });
});

test('the file name has the local date, late in the evening and just after midnight', () => {
  expect(backupFileName(new Date(2026, 0, 5, 23, 30))).toBe('guitar-map-backup-2026-01-05.json');
  expect(backupFileName(new Date(2026, 10, 25, 0, 30))).toBe('guitar-map-backup-2026-11-25.json');
});

// A machine set to UTC cannot tell the local date from the UTC one, so pick zones.
test.each([
  ['Pacific/Kiritimati', new Date(Date.UTC(2026, 0, 4, 10, 30))], // 00:30 on the 5th, UTC+14
  ['Pacific/Pago_Pago', new Date(Date.UTC(2026, 0, 6, 10, 30))], // 23:30 on the 5th, UTC-11
])('the file name has the local date, not the UTC one, in %s', (zone, date) => {
  vi.stubEnv('TZ', zone);
  try {
    expect(date.getDate()).toBe(5);
    expect(date.getUTCDate()).not.toBe(5);
    expect(backupFileName(date)).toBe('guitar-map-backup-2026-01-05.json');
  } finally {
    vi.unstubAllEnvs();
  }
});

const FILE = { app: 'guitar-map', version: 1, favorites: [], customTunings: [] };

test.each<[string, string]>([
  ['an empty file', ''],
  ['not JSON', 'not JSON'],
  ['cut short', JSON.stringify(FILE).slice(0, -1)],
  ['JSON null', 'null'],
  ['a number', '7'],
  ['a list', '[]'],
  ['a wrong app', JSON.stringify({ ...FILE, app: 'piano-map' })],
  ['no app', JSON.stringify({ ...FILE, app: undefined })],
  ['version 0', JSON.stringify({ ...FILE, version: 0 })],
  ['a later version', JSON.stringify({ ...FILE, version: 2 })],
  ['no version', JSON.stringify({ ...FILE, version: undefined })],
  ['a version in text', JSON.stringify({ ...FILE, version: '1' })],
  ['favorites that are not a list', JSON.stringify({ ...FILE, favorites: {} })],
  ['no custom tunings', JSON.stringify({ ...FILE, customTunings: undefined })],
])('a file that is not a backup is null: %s', (_, text) => {
  expect(parseBackup(JSON.stringify(FILE))).not.toBeNull();
  expect(parseBackup(text)).toBeNull();
});

test.each<[string, unknown]>([
  ['null', null],
  ['an unknown scale', fav('bad', 'C', { content: { kind: 'scale', root: 'C', scale: 'Klingon', degree: null } })],
  ['no id', { ...fav('bad', 'C'), id: undefined }],
  ['an empty id', fav('', 'C')],
  ['a numeric id', { ...fav('bad', 'C'), id: 7 }],
  ['no name', { ...fav('bad', 'C'), name: undefined }],
  ['an empty name', fav('bad', 'C', { name: '' })],
])('a corrupt favorite among good ones is skipped and counted: %s', (_, bad) => {
  const good = [fav('a', 'C'), fav('b', 'D')];
  expect(read([good[0], bad, good[1]])).toStrictEqual({ favorites: good, customTunings: [], skipped: 1 });
});

test('a corrupt tuning among good ones is skipped and counted, together with favorites', () => {
  const good = [custom('One'), custom('Two', 1)];
  const bad = { name: 'Bad', strings: [{ note: 'H', octave: 2 }] };
  expect(read([], [good[0], bad, good[1]])).toStrictEqual({ favorites: [], customTunings: good, skipped: 1 });
  expect(read([null], [bad, null]).skipped).toBe(3);
});

test('an imported name is cut to 200 characters without splitting one', () => {
  const [cut, whole] = read([
    fav('a', 'C', { name: '𝄫'.repeat(201) }),
    fav('b', 'C', { name: '𝄫'.repeat(200) }),
  ]).favorites;
  expect(cut.name).toBe('𝄫'.repeat(200));
  expect(whole.name).toBe('𝄫'.repeat(200));
});

test('imported data is plain, with the known fields only', () => {
  const backup = read([{ ...fav('a', 'C'), extra: 1 }], [{ ...custom('Mine'), extra: 1 }]);
  const merged = mergeBackup(storeOf([]), backup);
  expect(structuredClone(merged.favorites)).toStrictEqual([fav('a', 'C')]);
  expect(structuredClone(merged.customTunings)).toStrictEqual([custom('Mine')]);
});

test('settings in a file are not read, and merging gives the two lists only', () => {
  const backup = parseBackup(JSON.stringify({ ...FILE, favorites: [fav('a', 'C')], settings: { lefty: false } }))!;
  expect(backup).toStrictEqual({ favorites: [fav('a', 'C')], customTunings: [], skipped: 0 });
  const merged = mergeBackup({ ...storeOf([]), settings: { lefty: true } }, backup);
  expect(Object.keys(merged).sort()).toEqual(['added', 'already', 'customTunings', 'favorites']);
});

// ---- merging -------------------------------------------------------------------

test('importing the same file twice adds nothing the second time', () => {
  const { first, second } = mergeTwice(storeOf([fav('mine', 'A')]), parseBackup(backupText(FULL_STORE))!);
  expect(first.added).toEqual({ favorites: 7, customTunings: 2 });
  expect(second).toStrictEqual({ ...first, added: { favorites: 0, customTunings: 0 }, already: 9 });
});

test('favorites that differ only in tempo, meter or a chord length are different views', () => {
  const timed = (id: string, fields: { bpm?: number; beatsPerBar?: 3; beats?: number } = {}) => {
    const { beats, ...content } = fields;
    const chords = [{ degree: 1, quality: 'major' as const, ...(beats && { beats }) }];
    return fav(id, 'C', {
      content: { kind: 'progression', key: { root: 'C', tonality: 'major' }, chords, step: 0, ...content },
    });
  };
  const others = [timed('bpm', { bpm: 72 }), timed('meter', { beatsPerBar: 3 }), timed('beats', { beats: 8 })];
  expect(mergeBackup(storeOf([timed('plain')]), read(others)).added.favorites).toBe(3);
});

test('merging changes neither the store nor the backup', () => {
  const store = storeOf([fav('a', 'C')], [custom('Mine')]);
  const backup = read([fav('a', 'D'), fav('b', 'E')], [custom('Theirs'), custom(undefined, 1)]);
  const before = structuredClone({ store, backup });
  expect(mergeBackup(store, backup).added).toEqual({ favorites: 2, customTunings: 1 });
  expect({ store, backup }).toStrictEqual(before);
});

test('a tuning with stored strings keeps the stored name, and a preset is not added', () => {
  const store = storeOf([], [custom('Mine')]);
  const merged = mergeBackup(store, read([], [custom('Theirs'), { ...STANDARD, name: 'My standard' }]));
  expect(merged.customTunings).toStrictEqual([custom('Mine')]);
  expect(merged.added.customTunings).toBe(0);
  expect(merged.already).toBe(2);
});

test('a tuning repeated in the file is added once, and an unnamed one gets its auto-label', () => {
  const merged = mergeBackup(storeOf([]), read([], [custom(), custom('Again'), custom('', 1)]));
  expect(merged.customTunings).toStrictEqual([custom('C G C F A D'), custom('C G C F A D', 1)]);
  expect(merged.already).toBe(1);
});

test('stored tunings match in any key order, and an unreadable one is kept', () => {
  const reordered = { strings: custom().strings.map(({ note, octave }) => ({ octave, note })), name: 'Mine' };
  const unreadable = { name: 'Broken' } as Tuning;
  const merged = mergeBackup(storeOf([], [unreadable, reordered]), read([], [custom('Theirs')]));
  expect(merged.customTunings).toStrictEqual([unreadable, reordered]);
  expect(merged.already).toBe(1);
});

test('a tuning with a capo is added without it, or counted as already here (TICKET-041)', () => {
  const { first, second } = mergeTwice(
    storeOf([]),
    read([], [{ ...custom('Mine'), capo: 2 }, { ...custom('Mine'), capo: 5 }, { ...STANDARD, capo: 2 }]),
  );
  expect(first.customTunings).toStrictEqual([custom('Mine')]);
  expect(first.already).toBe(2);
  expect(second.customTunings).toStrictEqual([custom('Mine')]);
  expect(second.already).toBe(3);
});

test('favorites with a capo survive export and import, and the capo alone makes a different view (TICKET-041)', () => {
  const capo = (n: number) => fav('a', 'C', { tuning: { ...STANDARD, capo: n } });
  const store = storeOf([capo(2)]);
  expect(mergeBackup(storeOf([]), parseBackup(backupText(store))!).favorites).toStrictEqual([capo(2)]);

  const { first, second } = mergeTwice(store, read([capo(2), capo(3), fav('a', 'C')]));
  expect(first.favorites.map((f) => f.tuning.capo)).toEqual([2, 3, undefined]);
  expect(first.already).toBe(1);
  expect(second.added.favorites).toBe(0);
});

test('a backup entry with a capo or an Identify fret out of range is skipped and counted (TICKET-041)', () => {
  const beyond = fav('b', 'C', {
    tuning: { ...STANDARD, capo: 5 },
    content: { kind: 'identify', frets: [null, 3, 2, 0, 1, 20] },
    window: undefined,
  });
  const backup = read([fav('a', 'C', { tuning: { ...STANDARD, capo: 12 } }), beyond], [{ ...custom('Mine'), capo: 0 }]);
  expect(backup).toStrictEqual({ favorites: [], customTunings: [], skipped: 3 });
});

// What "the same content" means (TICKET-045, D01).

test('a favorite renamed since the backup keeps its new name', () => {
  const renamed = fav('a', 'C', { name: 'New name' });
  const merged = mergeBackup(storeOf([renamed]), read([fav('a', 'C')]));
  expect(merged.favorites).toStrictEqual([renamed]);
  expect(merged.added.favorites).toBe(0);
  expect(merged.already).toBe(1);
});

test('a stored name over 200 characters survives an export and import', () => {
  const store = storeOf([fav('a', 'C', { name: 'x'.repeat(300) })]);
  const merged = mergeBackup(store, parseBackup(backupText(store))!);
  expect(merged.added.favorites).toBe(0);
  expect(merged.favorites).toStrictEqual(store.favorites);
});

test.each<[string, Partial<Favorite>]>([
  ['content', { content: { kind: 'arpeggio', root: 'C', chord: 'major' } }],
  ['tuning', { tuning: custom('Mine') }],
  ['tuning name', { tuning: { ...STANDARD, name: 'Renamed' } }],
  ['window', { window: { startFret: 6, width: 5 } }],
])('an id clash with a different %s keeps both, with unique ids', (_, over) => {
  const stored = fav('a', 'C');
  const imported = fav('a', 'C', over);
  const merged = mergeBackup(storeOf([stored]), read([imported]));
  expect(merged.favorites).toStrictEqual([stored, { ...imported, id: expect.any(String) }]);
  expectUniqueIds(merged.favorites);
  expect(merged.added.favorites).toBe(1);
  expect(merged.already).toBe(0);
});

test('another key order and an undefined field on the stored side are the same content', () => {
  const { display: _display, ...imported } = fav('a', 'C');
  const stored: Favorite = {
    display: undefined,
    labelMode: 'degrees',
    window: { width: 5, startFret: 5 },
    content: { degree: null, scale: 'Dorian', root: 'C', kind: 'scale' },
    tuning: { strings: STANDARD.strings, name: STANDARD.name },
    name: 'Reordered',
    id: 'a',
  };
  const merged = mergeBackup(storeOf([stored]), read([imported]));
  expect(merged.favorites).toStrictEqual([stored]);
  expect(merged.already).toBe(1);
});

const UNREADABLE = { id: 'a', name: 'Broken', tuning: STANDARD } as Favorite;

test('an unreadable stored favorite is kept, and a second import still adds nothing', () => {
  const { first, second } = mergeTwice(storeOf([UNREADABLE]), read([fav('a', 'D')]));
  expect(first.favorites).toStrictEqual([UNREADABLE, fav('a', 'D', { id: expect.any(String) })]);
  expectUniqueIds(first.favorites);
  expect(second.favorites).toStrictEqual(first.favorites);
  expect(second.added.favorites).toBe(0);
});

// Clashing ids (TICKET-045, D02).

test('a clash imported twice is added once', () => {
  const { first, second } = mergeTwice(storeOf([fav('a', 'C')]), read([fav('a', 'D')]));
  expect(first.added.favorites).toBe(1);
  expect(first.already).toBe(0);
  expect(first.favorites[1].id).not.toBe('a');
  expect(second.added.favorites).toBe(0);
  expect(second.already).toBe(1);
});

test('a clash is recognised after its added copy is renamed', () => {
  const backup = read([fav('a', 'D')]);
  const [stored, copy] = mergeBackup(storeOf([fav('a', 'C')]), backup).favorites;
  const renamed = [stored, { ...copy, name: 'Renamed' }];
  const second = mergeBackup(storeOf(renamed), backup);
  expect(second.favorites).toStrictEqual(renamed);
  expect(second.already).toBe(1);
});

test.each([[['b', 'a']], [['a', 'b']]])('a clash and its twin under a free id are both added, in the order %s', (order) => {
  const { first, second } = mergeTwice(storeOf([fav('a', 'C')]), read(order.map((id) => fav(id, 'D'))));
  expect(first.added.favorites).toBe(2);
  expect(first.already).toBe(0);
  expect(ids(first.favorites)).toContain('b');
  expectUniqueIds(first.favorites);
  expect(second.added.favorites).toBe(0);
  expect(second.already).toBe(2);
});

test('a file with one id on two views keeps both', () => {
  const file = [fav('a', 'C'), fav('a', 'D')];
  const { first, second } = mergeTwice(storeOf([]), read(file));
  expect(first.favorites.map(view)).toStrictEqual(file.map(view));
  expect(first.favorites[0].id).toBe('a');
  expectUniqueIds(first.favorites);
  expect(second.added.favorites).toBe(0);
});

test('an entry repeated in the file is added once', () => {
  const merged = mergeBackup(storeOf([fav('a', 'C')]), read([fav('a', 'D'), fav('a', 'D')]));
  expect(merged.added.favorites).toBe(1);
  expect(merged.already).toBe(1);
});

test('a favorite with a free id is added even if its view is stored under another', () => {
  const merged = mergeBackup(storeOf([fav('a', 'C')]), read([fav('b', 'C')]));
  expect(merged.favorites).toStrictEqual([fav('a', 'C'), fav('b', 'C')]);
  expect(merged.already).toBe(0);
});

test('two favorites of one file with the same view and different ids are both kept', () => {
  const file = [fav('a', 'C'), fav('b', 'C')];
  expect(mergeBackup(storeOf([]), read(file)).favorites).toStrictEqual(file);
});

// ---- the report ----------------------------------------------------------------

test.each<[number, number, number, number, string]>([
  [12, 2, 3, 1, 'Added 12 favorites and 2 tunings. 3 were already here, 1 could not be read.'],
  [1, 1, 1, 0, 'Added 1 favorite and 1 tuning. 1 was already here.'],
  [2, 0, 0, 3, 'Added 2 favorites and 0 tunings. 3 could not be read.'],
  [0, 0, 4, 0, 'Added 0 favorites and 0 tunings. 4 were already here.'],
  [0, 3, 0, 0, 'Added 0 favorites and 3 tunings.'],
])('the report for %i favorites, %i tunings, %i already here, %i unreadable', (favorites, customTunings, already, skipped, text) => {
  expect(importReport({ added: { favorites, customTunings }, already }, skipped)).toBe(text);
});
