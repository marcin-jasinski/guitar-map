import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import Practice from './Practice.svelte';
import { INTERVAL_LABELS, NOTE_LABELS, newRound, type Quiz } from './quiz';
import { PRESET_TUNINGS } from './theory';

const markup = (rng: () => number, quiz: Quiz = 'name') =>
  render(Practice, { props: { tuning: PRESET_TUNINGS[0], quiz, rng } }).body.replace(/<!--.*?-->/g, '');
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

test('"Find the interval" marks the range, offers its strings and frets, and has no natural-notes switch (TICKET-039)', () => {
  const html = markup(() => 0, 'find');
  const band = html.match(/<rect[^>]*stroke="var\(--accent\)"[^>]*>/g) ?? [];
  const lit = [...html.matchAll(/<text[^>]*class="fretnum[^"]*\bon\b[^"]*"[^>]*>(\d+)</g)].map((m) => m[1]);
  const answers = html.match(/aria-label="Your answer".*?<\/div>/s)![0];
  const options = [...answers.matchAll(/<select.*?<\/select>/gs)].map(([select]) =>
    [...select.matchAll(/<option[^>]*>(\d+)</g)].map((m) => m[1]),
  );
  const frets = Array.from({ length: 13 }, (_, f) => String(f));

  expect(band).toHaveLength(1);
  // 13 frets, 46 units each.
  expect(band[0]).toContain('width="598"');
  expect(lit).toEqual(frets);
  expect(options).toEqual([['1', '2', '3', '4', '5', '6'], frets]);
  expect(html).not.toContain('Natural notes only');
  expect(markup(() => 0)).not.toMatch(/<rect[^>]*stroke="var\(--accent\)"/);
});

test('the unanswered neck of "Find the interval" draws the root alone (TICKET-039)', () => {
  const asked = new Set<string>();
  for (let i = 0; i < 12; i++) {
    // The root is string 5 fret 0; the second draw picks the interval.
    const draws = [13.5 / 78, (i + 0.5) / 12];
    const html = markup(() => draws.shift()!, 'find');
    const dots: string[] = dotsOf(html);

    expect(dots).toHaveLength(1);
    expect(dots[0]).toContain('aria-label="A, root, open string 5"');
    expect([...dots[0].matchAll(/<text[^>]*>(.*?)<\/text>/gs)].map((m) => m[1])).toEqual(['A']);
    const question = html.match(/role="status"[^>]*>(.*?)</)![1].match(/^Find the (\S+)\. The root is A, open string 5\.$/)!;
    asked.add(question[1]);
  }
  expect([...asked]).toEqual(INTERVAL_LABELS);
});

test('the unanswered page of "Hear the interval" is the same whatever the question, with no dot and no band (TICKET-039)', () => {
  const setup = { quiz: 'hear' as const, tuning: PRESET_TUNINGS[0], lastFret: 12, naturalsOnly: false };
  const chances = Array.from({ length: 50 }, (_, i) => () => (i + 0.5) / 50);
  const questions = new Set(chances.map((rng) => JSON.stringify(newRound(setup, rng).question)));
  const pages = new Set(chances.map((rng) => markup(rng, 'hear')));
  expect(questions.size).toBeGreaterThan(30);
  expect(pages.size).toBe(1);

  const [html] = pages;
  const answers = html.match(/aria-label="Your answer".*?<\/div>/s)![0];
  expect(dotsOf(html)).toHaveLength(0);
  expect(html.match(/role="status"[^>]*>(.*?)</)![1]).toBe('Which interval do you hear?');
  expect([...answers.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map((m) => m[1])).toEqual(INTERVAL_LABELS);
  expect(html).toContain('>Replay</button>');
  expect(html).not.toContain('>Next<');
  expect(html).not.toMatch(/<rect[^>]*stroke="var\(--accent\)"/);
  expect(html).not.toContain('Natural notes only');
  expect(markup(() => 0)).not.toContain('>Replay<');
});

test('with a capo the ranges start at the capo, and the third is the whole neck from there (TICKET-041)', () => {
  const ranges = (capo?: number) => {
    const tuning = { ...PRESET_TUNINGS[0], capo };
    const html = render(Practice, { props: { tuning, rng: () => 0 } }).body.replace(/<!--.*?-->/g, '');
    const group = html.match(/<div[^>]*aria-label="Fret range".*?<\/div>/s)![0];
    return [...group.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map((m) => m[1]);
  };
  expect(ranges()).toEqual(['0–4', '0–12', '0–24']);
  expect(ranges(5)).toEqual(['5–9', '5–17', '5–24']);
  expect(ranges(11)).toEqual(['11–15', '11–23', '11–24']);
});
