import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import Practice from './Practice.svelte';
import { NOTE_LABELS } from './quiz';
import { PRESET_TUNINGS } from './theory';

const markup = (rng: () => number) =>
  render(Practice, { props: { tuning: PRESET_TUNINGS[0], rng } }).body.replace(/<!--.*?-->/g, '');
/** Each dot whole: its label and its text. The neck itself also prints the open strings' names. */
const dotsOf = (html: string) => html.match(/<g[^>]*class="dot.*?<\/g>/gs) ?? [];

test('Practice shows one question, 12 answers, its settings and the score, and nothing to save or share (TICKET-039)', () => {
  const html = markup(() => 0.999);
  const answers = html.match(/aria-label="Your answer".*?<\/div>/s)![0];
  const ranges = html.match(/<div[^>]*aria-label="Fret range".*?<\/div>/s)![0];

  expect(dotsOf(html)).toHaveLength(1);
  expect([...answers.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map((m) => m[1])).toEqual(NOTE_LABELS);
  expect([...ranges.matchAll(/aria-pressed="(\w+)"[^>]*>(.*?)<\/button>/gs)].map((m) => [m[2], m[1]])).toEqual([
    ['0–4', 'false'], ['0–12', 'true'], ['0–24', 'false'],
  ]);
  expect(html).toMatch(/<input type="checkbox"[^>]*>\s*Natural notes only/);
  expect(html).toContain('Score: 0 / 0 · Streak: 0');
  expect(html).toContain('aria-label="Tuning preset"');
  expect(html).not.toContain('Favorites');
  expect(html).not.toContain('Copy link');
  expect(html).not.toContain('>Next<');
});

test('the unanswered dot tells its string and fret, never its note (TICKET-039)', () => {
  // Every cell of the default range: 6 strings of 13 frets, from the lowest string up.
  for (let i = 0; i < 78; i++) {
    const [string, fret] = [6 - Math.floor(i / 13), i % 13];
    const place = fret ? `string ${string} fret ${fret}` : `open string ${string}`;
    const html = markup(() => (i + 0.5) / 78);
    const dot = dotsOf(html)[0]!;

    expect(dot).toContain(`aria-label="?, note to name, ${place}"`);
    expect([...dot.matchAll(/<text[^>]*>(.*?)<\/text>/gs)].map((m) => m[1])).toEqual(['?']);
    expect(html.match(/role="status"[^>]*>(.*?)</)![1]).toBe(`Which note is ${place}?`);
  }
});
