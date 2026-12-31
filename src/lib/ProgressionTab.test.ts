import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import Progression from './Progression.svelte';
import { PRESET_TUNINGS, fretMidi, instrumentFor } from './theory';
import type { Chord } from './progression';
import type { ProgressionContent } from './store.svelte';

const DADGAD = PRESET_TUNINGS.find((t) => t.name === 'DADGAD')!;
const ii: Chord = { degree: 2, quality: 'min7' };
const V: Chord = { degree: 5, quality: 'dom7', pin: [null, null, 9, 10, 8, 10] }; // B F G D in standard
const I: Chord = { degree: 1, quality: 'major', pin: [null, 3, 2, 0, 1, 0] };

const html = (content: ProgressionContent, tuning = PRESET_TUNINGS[0]) =>
  render(Progression, {
    props: { content, tuning, snapshot: () => ({ tuning, content }), onLoad: () => {}, onBridge: () => {} },
  }).body;

/** The text of the soft note about ignored pins, or undefined. */
const pinNote = (chords: Chord[], tuning = PRESET_TUNINGS[0], tonality: 'major' | 'minor' = 'major') => {
  const body = html({ kind: 'progression', key: { root: 'C', tonality }, chords, step: 0 }, tuning);
  return [...body.matchAll(/<p class="warn[^>]*>([^<]*)</g)].map((m) => m[1]).find((t) => t.includes('ignored'));
};

test('a soft note names the chord whose pin is ignored, and only that one', () => {
  expect(pinNote([ii, V, { ...I, pin: undefined }], DADGAD)).toContain('ignored on G7:');
  // Beside a pin that fits, only the stale one is named: C E G C is no G7.
  expect(pinNote([ii, { ...V, pin: [null, null, 10, 9, 8, 8] }, I])).toContain('ignored on G7:');
});

test('every chord with an ignored pin is named', () => {
  expect(pinNote([ii, V, I], DADGAD)).toContain('ignored on G7, C:');
});

test('no note when every pin fits, or there is none', () => {
  expect(pinNote([ii, V, I])).toBeUndefined();
  expect(pinNote([ii], DADGAD)).toBeUndefined();
});

test('a string-count change and a tonality change are reported too', () => {
  const seven = PRESET_TUNINGS.find((t) => t.name === '7-string standard')!;
  expect(pinNote([ii, V], seven)).toContain('ignored on G7:');
  // E minor is the third degree of C major; in C minor that degree is E♭.
  const iii: Chord = { degree: 3, quality: 'minor', pin: [0, 2, 2, 0, 0, 0] };
  expect(pinNote([iii])).toBeUndefined();
  expect(pinNote([iii], PRESET_TUNINGS[0], 'minor')).toContain('ignored on E♭m:');
});

/** What the tempo and meter controls show. */
const controls = (fields: Pick<ProgressionContent, 'bpm' | 'beatsPerBar'> = {}) => {
  const body = html({ kind: 'progression', key: { root: 'C', tonality: 'major' }, chords: [ii], step: 0, ...fields });
  const input = (type: string) => body.match(new RegExp(`<input[^>]*type="${type}"[^>]*>`))![0].match(/ value="(\d+)"/)![1];
  const options = [...body.match(/<select[^>]*aria-label="Beats per bar".*?<\/select>/s)![0].matchAll(/<option([^>]*)>(\d+)/g)];
  return {
    number: input('number'),
    slider: input('range'),
    meters: options.map((o) => o[2]),
    meter: options.filter((o) => o[1].includes('selected')).map((o) => o[2]),
  };
};

test('tempo and meter show the stored values, or 100 BPM and 4 beats per bar', () => {
  const meters = ['2', '3', '4', '6'];
  expect(controls()).toEqual({ number: '100', slider: '100', meters, meter: ['4'] });
  expect(controls({ bpm: 72, beatsPerBar: 3 })).toEqual({ number: '72', slider: '72', meters, meter: ['3'] });
});

test('Click and Count-in start off, Chords starts on', () => {
  const body = html({ kind: 'progression', key: { root: 'C', tonality: 'major' }, chords: [ii], step: 0 });
  const group = body.match(/<div[^>]*aria-label="Metronome".*?<\/div>/s)![0];
  const toggles = [...group.matchAll(/<button[^>]*aria-pressed="(\w+)"[^>]*>([^<]*)</g)].map((m) => [m[2], m[1]]);
  expect(toggles).toEqual([['Click', 'false'], ['Count-in', 'false'], ['Chords', 'true']]);
});

test('the rail shows the length of a chord only when it is not 4 beats', () => {
  const lengths = [undefined, 1, 4, 8];
  const body = html({
    kind: 'progression',
    key: { root: 'C', tonality: 'major' },
    chords: lengths.map((beats) => ({ ...ii, beats })),
    step: 0,
  });
  const entries = [...body.matchAll(/<button class="entry.*?<\/button>/gs)].map((m) => m[0].match(/\d+ beats?\b/)?.[0]);
  expect(entries).toEqual([undefined, '1 beat', undefined, '8 beats']);
});

test('with a capo the rail names the shape beside the sounding chord (TICKET-041)', () => {
  const chords: Chord[] = [{ degree: 6, quality: 'min7' }, { degree: 7, alter: -1, quality: 'major' }];
  const rail = (capo?: number) => {
    const body = html(
      { kind: 'progression', key: { root: 'C', tonality: 'major' }, chords, step: 0 },
      { ...PRESET_TUNINGS[0], capo },
    );
    return [...body.matchAll(/<button class="entry.*?<\/button>/gs)].map((entry) =>
      [...entry[0].matchAll(/<span[^>]*>([^<]*)</g)].map((m) => m[1]),
    );
  };
  expect(rail(2)).toEqual([['Am7', 'Gm7 shape'], ['B♭', 'A♭ shape']]);
  expect(rail()).toEqual([['Am7'], ['B♭']]);
});

test.each(PRESET_TUNINGS.filter((t) => instrumentFor(t) === 'bass').map((t) => [t.name, t] as const))(
  'on %s the neck of the tab draws the notes of the progression on every string, and nothing else (TICKET-043)',
  (_, tuning) => {
    const chords: Chord[] = [ii, { ...V, pin: undefined }, { ...I, pin: undefined }];
    const body = html({ kind: 'progression', key: { root: 'C', tonality: 'major' }, chords, step: 0 }, tuning);
    const drawn = [...body.matchAll(/aria-label="([A-G][♯♭]?), [^"]*?(open )?string (\d+)(?: fret (\d+))?/g)].map(
      (m) => `${m[3]}:${m[2] ? 0 : m[4]} ${m[1]}`,
    );
    // ii–V–I in C major stays inside C major, so these are all the notes there are to show.
    const C_MAJOR: Record<number, string> = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
    const expected = tuning.strings.flatMap((_, s) =>
      Array.from({ length: 25 }, (_, f) => [f, C_MAJOR[fretMidi(tuning, s, f) % 12]] as const)
        .filter(([, name]) => name)
        .map(([f, name]) => `${tuning.strings.length - s}:${f} ${name}`),
    );
    expect(drawn.sort()).toEqual(expected.sort());
  },
);
