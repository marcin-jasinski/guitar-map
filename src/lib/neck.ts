/**
 * Where a fret lies across the drawn neck, and back. A left-handed neck is mirrored here,
 * in the geometry, never with a CSS or SVG scale, which would mirror the text (TICKET-040).
 * Pure; the last fret is an argument, never assumed.
 */

/** Width of one fret's cell. */
export const FRET_W = 46;
/** From the nut end of the drawing to the centre of fret 0. */
const NUT_PAD = 46;
/** From the cell past the last fret to the other end of the drawing. */
const END_PAD = 18;

export const neckWidth = (lastFret: number) => NUT_PAD + (lastFret + 1) * FRET_W + END_PAD;

/** The centre of a fret's cell. */
export function fretX(fret: number, lastFret: number, lefty: boolean): number {
  const x = NUT_PAD + fret * FRET_W;
  return lefty ? neckWidth(lastFret) - x : x;
}

/** The fret whose cell is at `x`; past either end, the nearest one. */
export function fretAt(x: number, lastFret: number, lefty: boolean): number {
  const fromNut = lefty ? neckWidth(lastFret) - x : x;
  return Math.max(0, Math.min(lastFret, Math.round((fromNut - NUT_PAD) / FRET_W)));
}
