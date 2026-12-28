import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import Progression from './Progression.svelte';
import { PRESET_TUNINGS } from './theory';
import type { Chord } from './progression';

const DADGAD = PRESET_TUNINGS.find((t) => t.name === 'DADGAD')!;
const ii: Chord = { degree: 2, quality: 'min7' };
const V: Chord = { degree: 5, quality: 'dom7', pin: [null, null, 9, 10, 8, 10] }; // B F G D in standard
const I: Chord = { degree: 1, quality: 'major', pin: [null, 3, 2, 0, 1, 0] };

/** The text of the soft note about ignored pins, or undefined. */
const pinNote = (chords: Chord[], tuning = PRESET_TUNINGS[0], tonality: 'major' | 'minor' = 'major') => {
  const content = { kind: 'progression' as const, key: { root: 'C', tonality }, chords, step: 0 };
  const { body } = render(Progression, {
    props: { content, tuning, snapshot: () => ({ tuning, content }), onLoad: () => {}, onBridge: () => {} },
  });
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
