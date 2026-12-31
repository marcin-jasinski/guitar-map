import { afterEach, describe, expect, test } from 'vitest';
import { render } from 'svelte/server';
import TuningPicker from './TuningPicker.svelte';
import { setLefty, store } from './store.svelte';
import { PRESET_TUNINGS, type Tuning } from './theory';

afterEach(() => {
  delete store.settings;
  store.customTunings = [];
});

const grid = (tuning = PRESET_TUNINGS[0]) => {
  const body = render(TuningPicker, { props: { tuning } }).body;
  return { body, rows: body.slice(body.indexOf('class="strings'), body.indexOf('class="note')) };
};

test('strings are listed highest first, the same way round as the neck', () => {
  const selected = [...grid().rows.matchAll(/<option value="([^"]+)" selected="">/g)].map((m) => m[1]);
  // note, octave, note, octave… from the top row down.
  expect(selected).toEqual(['E', '4', 'B', '3', 'G', '3', 'D', '3', 'A', '2', 'E', '2']);
});

test('strings are numbered from the highest, matching the fretboard', () => {
  const { rows } = grid();
  const numbers = (re: RegExp) => [...rows.matchAll(re)].map((m) => Number(m[1]));
  for (const re of [
    /class="num[^"]*">(\d)</g,
    /aria-label="String (\d) note"/g,
    /aria-label="String (\d) octave"/g,
    /aria-label="Remove string (\d)"/g,
  ]) {
    expect(numbers(re), String(re)).toEqual([1, 2, 3, 4, 5, 6]);
  }
  // The bottom row pairs the number with the pitch: low E is string 6.
  const selected = [...rows.slice(rows.indexOf('String 6 note')).matchAll(/<option value="([^"]+)" selected="">/g)];
  expect(selected.map((m) => m[1])).toEqual(['E', '2']);
});

test('the octave column is labelled, not left as bare numbers', () => {
  const { body } = grid();
  expect(body).toContain('>octave</span>');
  expect(body).toContain('>note</span>');
  expect(body).toContain('middle C is C4');
});

test('a seven-string tuning lists all seven', () => {
  const numbers = [...grid(PRESET_TUNINGS[7]).rows.matchAll(/String (\d) note"/g)].map((m) =>
    Number(m[1]),
  );
  expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test('the "Left-handed neck" checkbox is under the tuning select and shows the setting', () => {
  const checkbox = () => {
    const { body } = grid();
    const [label] = body.match(/<label class="check[^]*?<\/label>/)!;
    expect(label).toContain('Left-handed neck');
    expect(body.indexOf(label)).toBeGreaterThan(body.indexOf('aria-label="Tuning preset"'));
    expect(body.indexOf(label)).toBeLessThan(body.indexOf('<details'));
    return label.match(/<input type="checkbox"[^>]*>/)![0];
  };
  expect(checkbox()).not.toContain('checked');
  // Drawing it saves nothing.
  expect(store).not.toHaveProperty('settings');
  setLefty(true);
  expect(checkbox()).toContain('checked');
});

test('the "Capo" select is under the tuning select, offers None and 1 to 11, and shows the capo (TICKET-041)', () => {
  const capo = (tuning: Tuning) => {
    const { body } = grid(tuning);
    expect(body).toMatch(/<label for="capo"[^>]*>Capo<\/label>/);
    const [select] = body.match(/<select id="capo"[^]*?<\/select>/)!;
    expect(body.indexOf(select)).toBeGreaterThan(body.indexOf('aria-label="Tuning preset"'));
    expect(body.indexOf(select)).toBeLessThan(body.indexOf('<details'));
    const options = [...select.matchAll(/<option value="(\d+)"([^>]*)>([^<]*)/g)];
    expect(options.map((m) => m[3])).toEqual(['None', ...Array.from({ length: 11 }, (_, i) => String(i + 1))]);
    return options.filter((m) => m[2].includes('selected')).map((m) => m[3]);
  };
  expect(capo(PRESET_TUNINGS[0])).toEqual(['None']);
  expect(capo({ ...PRESET_TUNINGS[0], capo: 11 })).toEqual(['11']);
});

describe('the tuning list (TICKET-043)', () => {
  const GUITAR = [
    'Standard', 'Drop D', 'Half-step down', 'DADGAD', 'Open G', 'Open D', 'All-fourths', '7-string standard',
  ];
  const BASS = ['Bass — standard', 'Bass — drop D', 'Bass — 5-string', 'Bass — 6-string'];
  const FIFTHS: Tuning = { name: 'Fifths', strings: ['C', 'G', 'D', 'A'].map((note, i) => ({ note, octave: [1, 1, 2, 2][i] })) };

  /** The groups with their options, the options after the last group, and the selected ones. */
  const list = (tuning: Tuning) => {
    const [select] = grid(tuning).body.match(/<select aria-label="Tuning preset"[^]*?<\/select>/)!;
    const values = (html: string) => [...html.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
    const groups = [...select.matchAll(/<optgroup[^>]*label="([^"]*)"[^]*?<\/optgroup>/g)];
    return {
      groups: groups.map((m) => [m[1], values(m[0])]),
      ungrouped: values(select.replace(/<optgroup[^]*?<\/optgroup>/g, '')),
      last: values(select).at(-1),
      selected: [...select.matchAll(/<option value="([^"]*)" selected/g)].map((m) => m[1]),
    };
  };

  test('presets are grouped as Guitar and Bass, and there is no group Yours without custom tunings', () => {
    for (const tuning of PRESET_TUNINGS) {
      expect(list(tuning)).toMatchObject({
        groups: [['Guitar', GUITAR], ['Bass', BASS]],
        ungrouped: [],
        selected: [tuning.name],
      });
    }
  });

  test('custom tunings are in Yours, a bass too', () => {
    store.customTunings = [FIFTHS];
    expect(list(FIFTHS)).toMatchObject({
      groups: [['Guitar', GUITAR], ['Bass', BASS], ['Yours', ['Fifths']]],
      ungrouped: [],
      selected: ['Fifths'],
    });
  });

  test('an unsaved tuning is selected and last, outside the groups', () => {
    store.customTunings = [FIFTHS];
    const unsaved: Tuning = { strings: [{ note: 'C', octave: 1 }, ...PRESET_TUNINGS[8].strings.slice(1)] };
    expect(list(unsaved)).toMatchObject({
      groups: [['Guitar', GUITAR], ['Bass', BASS], ['Yours', ['Fifths']]],
      ungrouped: ['C A D G'],
      last: 'C A D G',
      selected: ['C A D G'],
    });
  });
});
