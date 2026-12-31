import { expect, test } from 'vitest';
import { FRET_W, fretAt, fretX, neckWidth } from './neck';
import { LAST_FRET } from './theory';

const frets = Array.from({ length: LAST_FRET + 1 }, (_, f) => f);

test.each([false, true])('every fret maps to an x and back (lefty: %s)', (lefty) => {
  expect(frets).toHaveLength(25);
  expect(frets.map((f) => fretAt(fretX(f, LAST_FRET, lefty), LAST_FRET, lefty))).toEqual(frets);
});

test('a left-handed neck is the mirror image: the nut on the right', () => {
  expect([fretX(0, LAST_FRET, false), fretX(24, LAST_FRET, false)]).toEqual([46, 1150]);
  expect([fretX(0, LAST_FRET, true), fretX(24, LAST_FRET, true)]).toEqual([1168, 64]);
});

test.each([false, true])('a point between two centres belongs to the nearer fret (lefty: %s)', (lefty) => {
  const towardsBridge = lefty ? -1 : 1;
  for (const f of frets.slice(0, -1)) {
    const x = fretX(f, LAST_FRET, lefty);
    expect(fretAt(x + towardsBridge * (FRET_W / 2 - 1), LAST_FRET, lefty)).toBe(f);
    expect(fretAt(x + towardsBridge * (FRET_W / 2 + 1), LAST_FRET, lefty)).toBe(f + 1);
  }
});

test('a point beyond either end is the fret at that end', () => {
  const right = neckWidth(LAST_FRET);
  for (const x of [0, -500]) {
    expect(fretAt(x, LAST_FRET, false)).toBe(0);
    expect(fretAt(x, LAST_FRET, true)).toBe(24);
  }
  for (const x of [right, right + 500]) {
    expect(fretAt(x, LAST_FRET, false)).toBe(24);
    expect(fretAt(x, LAST_FRET, true)).toBe(0);
  }
});

test('a shorter neck mirrors within its own width', () => {
  expect(neckWidth(20)).toBe(neckWidth(24) - 4 * FRET_W);
  expect(fretX(20, 20, true)).toBe(fretX(24, 24, true));
  expect(fretAt(fretX(3, 20, true), 20, true)).toBe(3);
  expect(fretAt(-500, 20, true)).toBe(20);
});

test.each([false, true])('with last fret 19 every fret maps back, and the far end is fret 19 (lefty: %s)', (lefty) => {
  const short = frets.slice(0, 20);
  expect(short.map((f) => fretAt(fretX(f, 19, lefty), 19, lefty))).toEqual(short);
  const [nut, end] = lefty ? [neckWidth(19), 0] : [0, neckWidth(19)];
  expect([fretAt(nut, 19, lefty), fretAt(end, 19, lefty)]).toEqual([0, 19]);
});
