import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import ChordNames from './ChordNames.svelte';
import { PRESET_TUNINGS } from './theory';

const X = null;
const tuningOf = (name: string) => PRESET_TUNINGS.find((t) => t.name === name)!;

const names = (frets: (number | null)[], tuning = 'Standard') => {
  const { body } = render(ChordNames, { props: { tuning: tuningOf(tuning), frets, onOpen: () => {} } });
  const html = body.replace(/<!--.*?-->/g, '');
  return {
    html,
    best: html.match(/<strong[^>]*>(.*?)<\/strong>/)?.[1],
    also: [...html.matchAll(/<li[^>]*><span[^>]*>(.*?)<\/span>/g)].map((m) => m[1]),
    links: [...html.matchAll(/<button[^>]*aria-label="([^"]*)"[^>]*>Open in Chord tab<\/button>/g)].map((m) => m[1]),
  };
};

test('the best name stands apart and the others follow as "also", in order (TICKET-036)', () => {
  const { html, best, also, links } = names([X, 0, 2, 0, 1, 0]);
  expect(best).toBe('Am7');
  expect(html).toContain('Also');
  expect(also).toEqual(['C6/A', 'C/A']);
  expect(links).toEqual(['Open in Chord tab: Am7', 'Open in Chord tab: C6/A', 'Open in Chord tab: C/A']);
});

test('a single match has no "also"', () => {
  const { html, best, links } = names([X, 3, 2, 0, 1, 0]);
  expect(best).toBe('C');
  expect(links).toEqual(['Open in Chord tab: C']);
  expect(html).not.toContain('Also');
});

test('a match without its 5th says so', () => {
  expect(names([3, X, 3, 4, X, X]).best).toBe('G7 (no 5th)');
});

test('the same frets in DADGAD are named by their sounding notes', () => {
  expect(names([X, 3, 2, 0, 1, 0], 'DADGAD').best).toBe('C9');
});

test.each([
  ['all muted', [X, X, X, X, X, X]],
  ['one note in three octaves', [0, X, 2, X, X, 0]],
  ['two different notes', [0, 2, 2, X, 0, 0]],
])('%s asks for more notes', (_, frets) => {
  const { html, best } = names(frets);
  expect(html).toContain('Add at least three different notes');
  expect(html).not.toContain('No common chord name fits');
  expect(best).toBeUndefined();
});

test('notes that no name fits are listed once each, low to high', () => {
  // F2 F♯3 G3 F4: string 5 sounds above string 4, and F twice.
  const { html, best, links } = names([1, 10, 4, X, 6, X]);
  expect(html).toMatch(/<p[^>]*>F F♯ G<\/p>/);
  expect(html).toContain('No common chord name fits');
  expect(html).not.toContain('Add at least');
  expect(best).toBeUndefined();
  expect(links).toEqual([]);
});
