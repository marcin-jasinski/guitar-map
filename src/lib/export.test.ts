import { describe, expect, test } from 'vitest';
import { fileSlug, fitTitle } from './export';

describe('fileSlug', () => {
  test('a favorite name becomes a plain file name', () => {
    expect(fileSlug('C Major (Ionian) — Standard — frets 5–9')).toBe('c-major-ionian-standard-frets-5-9');
  });

  test('accidentals are spelled out', () => {
    expect(fileSlug('F♯ Major')).toBe('fsharp-major');
    expect(fileSlug('B♭7')).toBe('bflat7');
    expect(fileSlug('F𝄪')).toBe('fdouble-sharp');
    expect(fileSlug('B𝄫')).toBe('bdouble-flat');
  });

  test('punctuation collapses to single dashes, with none at the ends', () => {
    expect(fileSlug('  ../C + G7/B:  "x"?  ')).toBe('c-g7-b-x');
  });

  test('at most 80 characters, and the cut leaves no dash at the end', () => {
    expect(fileSlug('a'.repeat(200))).toBe('a'.repeat(80));
    expect(fileSlug(`${'a'.repeat(79)} bc`)).toBe('a'.repeat(79));
  });

  test('a name with nothing to keep falls back to guitar-map', () => {
    expect(fileSlug('')).toBe('guitar-map');
    expect(fileSlug('— … ?!')).toBe('guitar-map');
  });
});

describe('fitTitle', () => {
  // Every character is half as wide as the font is tall.
  const measure = (text: string, size: number) => ([...text].length * size) / 2;

  test('a title that fits is left alone', () => {
    expect(fitTitle('C major — Standard', 1000, measure)).toEqual({ text: 'C major — Standard', size: 20 });
  });

  test('a longer one shrinks before it is cut', () => {
    expect(fitTitle('a'.repeat(60), 500, measure)).toEqual({ text: 'a'.repeat(60), size: 16 });
  });

  test('one too long at the smallest size is cut to fit, never through a character', () => {
    const { text, size } = fitTitle('𝄫'.repeat(20_000), 600, measure);
    expect(size).toBe(12);
    expect(text).toBe(`${'𝄫'.repeat(99)}…`);
  });
});
