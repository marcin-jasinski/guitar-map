import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import App from './App.svelte';
import { SCALES, SCALE_GROUPS } from './lib/theory';

/**
 * Smoke test: the unit tests cover the theory, but only rendering catches an app
 * that blows up on mount. Server rendering needs no browser and no extra deps.
 */
test('the app renders the default view — C major on a standard-tuned neck', () => {
  const { body } = render(App);

  expect(body).toContain('Guitar Map');
  expect(body).toContain('C Major (Ionian)');
  expect(body).toContain('frets 5–9');
  expect(body).toContain('Diatonic triads');

  // The neck always draws frets 0–24; only the notes are scoped to the position.
  expect(body.match(/class="fretnum/g)).toHaveLength(25);
  // Every dot carries a text label and an ARIA label, so nothing is colour-only (§1).
  expect(body).toContain('aria-label="A, 6, string 1 fret 5"');
  // Default view is in-position, so open strings carry no dot.
  expect(body).not.toContain('fret 0"');
  expect(body).not.toContain('fret 12"');
});

test('the degree chips start as triads (TICKET-038)', () => {
  const { body } = render(App);
  const group = body.match(/<div[^>]*aria-label="Diatonic chord size".*?<\/div>/s)![0];
  const buttons = [...group.matchAll(/<button[^>]*aria-pressed="(\w+)"[^>]*>(.*?)<\/button>/gs)];
  expect(buttons.map((b) => [b[2], b[1]])).toEqual([['Triads', 'true'], ['7ths', 'false']]);
});

test('the scale select lists every scale once, under four headings (TICKET-042)', () => {
  const { body } = render(App);
  const select = body.match(/<select[^>]*aria-label="Scale".*?<\/select>/s)![0];
  const values = (html: string) => [...html.matchAll(/<option[^>]*value="([^"]*)"/g)].map((m) => m[1]);
  const groups = [...select.matchAll(/<optgroup[^>]*label="([^"]*)".*?<\/optgroup>/gs)];

  expect(groups.map((g) => g[1])).toEqual(['Major modes', 'Minor', 'Pentatonic and blues', 'Dominant and symmetric']);
  // theory.test.ts pins who belongs where; here, that the markup keeps each scale under its heading.
  expect(groups.map((g) => values(g[0]))).toEqual(SCALE_GROUPS.map((g) => g.types));
  expect(groups.flatMap((g) => values(g[0])).sort()).toEqual(Object.keys(SCALES).sort());
  expect(values(select)).toHaveLength(Object.keys(SCALES).length); // none outside the groups
});
