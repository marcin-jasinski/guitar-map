import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import ScalesThatFit from './ScalesThatFit.svelte';

const list = (root: string, type: string) => {
  const { body } = render(ScalesThatFit, { props: { root, type, onOpen: () => {} } });
  return { body, entries: [...body.matchAll(/<li[^>]*><button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]) };
};

test('more than five scales show the first five and "Show all" (TICKET-038)', () => {
  const { body, entries } = list('C', 'major');
  expect(entries).toEqual([
    'C Major (Ionian)', 'C Lydian', 'C Mixolydian', 'C Major pentatonic', 'C Major blues',
  ]);
  expect(body).toContain('Show all 7');
});

test('up to five scales show without "Show all"', () => {
  const { body, entries } = list('C', 'dom7');
  expect(entries).toEqual(['C Mixolydian', 'C Phrygian dominant', 'C Diminished (half–whole)']);
  expect(body).not.toContain('Show all');
  // Exactly five fit, so there is nothing more to show.
  expect(list('C', 'dim').entries).toHaveLength(5);
  expect(list('C', 'dim').body).not.toContain('Show all');
});

test('a chord that no scale fits says so', () => {
  const { body, entries } = list('C', 'maj7♯5');
  expect(entries).toEqual([]);
  expect(body).toContain('No scale here holds every note of this chord.');
});

test('a root outside the root menu gives scales on its enharmonic root', () => {
  expect(list('C♭', 'dom7').entries[0]).toBe('B Mixolydian');
  expect(list('E𝄫', 'dom7').entries[0]).toBe('D Mixolydian');
});
