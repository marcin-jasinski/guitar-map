import { afterEach, expect, test, vi } from 'vitest';
import { decodeView, encodeView, takeLink } from './share';
import type { Snapshot } from './store.svelte';
import { CHORDS, PRESET_TUNINGS, type Tuning } from './theory';
import { PROG_CAP, type Chord } from './progression';

const STANDARD = PRESET_TUNINGS[0];
const VIEW = {
  window: { startFret: 5, width: 5 },
  labelMode: 'degrees',
  display: { mode: 'octaves', octaves: 2, anchor: 1 },
} as const;

const scaleView = (tuning: Tuning = STANDARD): Snapshot => ({
  tuning,
  content: { kind: 'scale', root: 'E♭', scale: 'Natural minor (Aeolian)', degree: 2 },
  ...VIEW,
});

/** The longest link the app can make, a long tuning name aside: every optional
 *  field on every chord, and the chord quality with the most UTF-8 bytes. */
const longestQuality = Object.keys(CHORDS).reduce((a, b) =>
  new TextEncoder().encode(b).length > new TextEncoder().encode(a).length ? b : a,
);
const FULL_CHORD: Chord = {
  degree: 7,
  alter: -1,
  quality: longestQuality,
  of: { degree: 5, alter: -1 },
  pin: [10, 12, 12, 11, 10, 10, 12, 12],
  beats: 16,
};
const longProgression: Snapshot = {
  tuning: {
    name: '8-string, all flats',
    strings: Array.from({ length: 8 }, (_, i) => ({ note: 'B♭', octave: i })),
  },
  content: {
    kind: 'progression',
    key: { root: 'B♭', tonality: 'minor' },
    chords: Array.from({ length: PROG_CAP }, () => FULL_CHORD),
    step: PROG_CAP - 1,
    bpm: 240,
    beatsPerBar: 6,
  },
};

const VIEWS: [string, Snapshot][] = [
  ['scale with a selected degree', scaleView()],
  [
    'scale with 7ths',
    { tuning: STANDARD, content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: 5, sevenths: true }, ...VIEW },
  ],
  ['slash chord', { tuning: STANDARD, content: { kind: 'chord', slots: [{ root: 'C', type: 'major', bass: 4 }] }, ...VIEW }],
  [
    '3-chord overlay',
    {
      tuning: STANDARD,
      content: {
        kind: 'chord',
        slots: [{ root: 'C♭', type: 'major' }, { root: 'E𝄫', type: 'm7♭5' }, { root: 'F♯', type: 'sus4' }],
      },
      ...VIEW,
    },
  ],
  ['arpeggio', { tuning: STANDARD, content: { kind: 'arpeggio', root: 'F♯', chord: 'm7♭5' }, ...VIEW }],
  ['32-chord progression with pins, tempo, meter and lengths', longProgression],
  [
    'progression without tempo, meter or lengths',
    {
      tuning: STANDARD,
      content: { kind: 'progression', key: { root: 'C', tonality: 'major' }, chords: [{ degree: 1, quality: 'major' }], step: 0 },
    },
  ],
  ['tuning with a capo (TICKET-041)', scaleView({ ...STANDARD, capo: 2 })],
  ['named custom tuning', scaleView({ name: 'Low B♭ 𝄫 ąę', strings: [{ note: 'B♭', octave: 1 }, ...STANDARD.strings.slice(1)] })],
];

/** A `#v1=` hash of arbitrary bytes, one per character, valid or not. */
const hashOfBytes = (bytes: string) =>
  '#v1=' + btoa(bytes).replace(/[+/=]/g, (ch) => ({ '+': '-', '/': '_' })[ch] ?? '');
const hashOf = (text: string) => hashOfBytes(String.fromCharCode(...new TextEncoder().encode(text)));

test.each(VIEWS)('a link round-trips: %s', (_, view) => {
  expect(decodeView(encodeView(view))).toStrictEqual(view);
});

test.each(VIEWS)('a link is the base64url of the UTF-8 JSON, unpadded: %s', (_, view) => {
  const hash = encodeView(view);
  expect(hash).toMatch(/^#v1=[A-Za-z0-9_-]+$/);
  expect(hash).toBe(hashOf(JSON.stringify(view)));
});

test('the longest 32-chord link is under 8 000 characters', () => {
  expect(encodeView(longProgression).length).toBeLessThan(8000);
});

test('a link cut short anywhere is null', () => {
  const hash = encodeView(scaleView());
  for (let end = 0; end < hash.length; end++) expect(decodeView(hash.slice(0, end)), `cut at ${end}`).toBeNull();
});

// Valid JSON of a valid view, but for one byte in the tuning name. The root
// is made ASCII first, so that byte is the only thing wrong.
const asciiView = JSON.stringify(scaleView()).replace('E♭', 'E');
const utf8Broken = asciiView.replace('Standard', 'St\u00ffndard');

const payload = encodeView(scaleView()).slice('#v1='.length);

test.each<[string, string]>([
  ['empty', ''],
  ['a bare #', '#'],
  ['another hash', '#foo'],
  ['no payload', '#v1='],
  ['a later version', `#v2=${payload}`],
  ['no #', `v1=${payload}`],
  ['not base64', '#v1=***'],
  ['padded', `#v1=${payload}=`],
  ['a space inside', `#v1=${payload.slice(0, 8)} ${payload.slice(8)}`],
  ['a trailing newline', `#v1=${payload}\n`],
  ['an impossible base64 length', '#v1=A'],
  ['not JSON', hashOf('not JSON')],
  ['JSON but not a view', hashOf('null')],
  ['an unknown scale', hashOf(JSON.stringify(scaleView()).replace('Natural minor (Aeolian)', 'Klingon'))],
  ['broken UTF-8', hashOfBytes(utf8Broken)],
])('an unreadable hash is null: %s', (_, hash) => {
  expect(decodeView(hash)).toBeNull();
});

test('the broken UTF-8 case fails on its one bad byte only', () => {
  expect(decodeView(hashOfBytes(asciiView))).not.toBeNull();
});

test('a hash over 16 000 characters is null, even for a valid view', () => {
  const named = (length: number) => scaleView({ name: 'x'.repeat(length), strings: STANDARD.strings });
  const spare = 16_000 - encodeView(named(0)).length;
  // Three name characters make four of the hash, so step up to the limit exactly.
  let length = Math.floor((spare * 3) / 4) - 3;
  while (encodeView(named(length + 1)).length <= 16_000) length++;

  expect(encodeView(named(length))).toHaveLength(16_000);
  expect(decodeView(encodeView(named(length)))).toStrictEqual(named(length));
  expect(encodeView(named(length + 1)).length).toBeGreaterThan(16_000);
  expect(decodeView(encodeView(named(length + 1)))).toBeNull();
});

test('a decoded view carries only the known fields', () => {
  const extra = { ...scaleView(), id: 'abc', name: 'mine' };
  expect(decodeView(hashOf(JSON.stringify(extra)))).toStrictEqual(scaleView());
});

test.each<[string, unknown]>([
  ['an empty object', {}],
  ['an array', [scaleView()]],
  ['no tuning', { ...scaleView(), tuning: undefined }],
  ['no content', { ...scaleView(), content: undefined }],
  ['a mistyped field', { ...scaleView(), labelMode: 7 }],
])('a schema-invalid hash is null: %s', (_, value) => {
  expect(decodeView(hashOf(JSON.stringify(value)))).toBeNull();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** An address bar at `url`; returns the `replaceState` spy. */
function visit(url: string) {
  const replaceState = vi.fn();
  vi.stubGlobal('location', new URL(url));
  vi.stubGlobal('history', { replaceState });
  return replaceState;
}
const PAGE = 'https://example.com/some/path?from=test';

test('a link is taken out of the address bar, which keeps its path and query', () => {
  const replaceState = visit(PAGE + encodeView(scaleView()));
  expect(takeLink()).toStrictEqual(scaleView());
  expect(replaceState.mock.calls).toEqual([[null, '', PAGE]]);
});

test.each(['#foo', `#v2=${payload}`, '#v1=***'])('an unreadable link is null, and still taken out: %s', (hash) => {
  const replaceState = visit(PAGE + hash);
  expect(takeLink()).toBeNull();
  expect(replaceState.mock.calls).toEqual([[null, '', PAGE]]);
});

test.each(['', '#'])('an empty hash is not a link: "%s"', (hash) => {
  const replaceState = visit(PAGE + hash);
  expect(takeLink()).toBeUndefined();
  expect(replaceState).not.toHaveBeenCalled();
});

test('without an address bar there is no link', () => {
  vi.stubGlobal('location', undefined);
  vi.stubGlobal('history', undefined);
  expect(takeLink()).toBeUndefined();
});
