import { expect, test } from 'vitest';
import { render } from 'svelte/server';
import Fretboard from './Fretboard.svelte';
import { PRESET_TUNINGS } from './theory';
import { board, noteMap, type Barre, type Dot, type NeckSelection } from './view';
import type { Content, Display } from './store.svelte';

const tuning = PRESET_TUNINGS[0];
const win = { startFret: 5, width: 5 };
const scale: Content = { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null };
const chord: Content = { kind: 'chord', slots: [{ root: 'F', type: 'major' }] };

const draw = (content: Content, display: Display, w = win, selection: NeckSelection | null = null, onPickCell?: () => void) => {
  const dots = noteMap(content, 'names');
  const neck = board(tuning, w, content, dots, display);
  return render(Fretboard, {
    props: {
      tuning, dots, win: w, selection,
      cells: neck.cells,
      barre: neck.barre,
      ghosts: neck.ghosts,
      showWindow: display.mode === 'position',
      onCenter: () => {},
      onPlayNote: () => {},
      onPickRoot: () => {},
      onPickCell,
    },
  }).body;
};

test('whole-neck mode drops the window band and dims nothing', () => {
  const body = draw(scale, { mode: 'whole', octaves: 1, anchor: 0 });
  expect(body).not.toContain('var(--accent)" opacity=".14"');
  expect(body).not.toContain('faded');
  expect(body).toContain('open string 1"');
  expect(body).toContain('fret 24"');
});

test('open strings draw as a ring, not a filled dot', () => {
  const body = draw(scale, { mode: 'whole', octaves: 1, anchor: 0 });
  expect(body).toContain('stroke-width="3.5"');
  // Ringed but not dashed: an open string is played, unlike a ghost.
  expect(body).toContain('open string 6"');
});

test('a selection frames the region it isolates', () => {
  const body = draw(scale, { mode: 'whole', octaves: 1, anchor: 0 }, win, {
    fromString: 1, toString: 3, fromFret: 2, toFret: 6,
  });
  expect(body).toContain('Clear selection');
  // Pins the cell→pixel geometry, and with it the string axis: string 3 is nearer
  // the top than string 1, so the box hangs off the *higher* index.
  expect(body).toContain('x="115" y="90" width="230" height="102"');
  // Indices 1–3 from the bottom are strings 3–5 as a guitarist counts them.
  expect(body).toContain('Showing strings 3–5');
});

test('strings are numbered from the high e down, and muted ones get a ×', () => {
  const dots = noteMap(chord, 'names');
  const neck = board(tuning, win, chord, dots, { mode: 'whole', octaves: 1, anchor: 0 });
  const body = render(Fretboard, {
    props: {
      tuning, dots, win, muted: [0, 5], cells: neck.cells, barre: null, ghosts: neck.ghosts,
      showWindow: false, onCenter: () => {}, onPlayNote: () => {}, onPickRoot: () => {},
    },
  }).body;
  // F on the low E (index 0) at fret 1 is string 6.
  expect(body).toContain('string 6 fret 1"');
  expect(body.match(/>×</g)).toHaveLength(2);
});

test('a neck that reports the clicked cell does not offer dragging (TICKET-036)', () => {
  const whole: Display = { mode: 'whole', octaves: 1, anchor: 0 };
  expect(draw(scale, whole)).toContain('Drag across the neck');
  expect(draw(scale, whole, win, null, () => {})).not.toContain('Drag across the neck');
});

test('position mode keeps the window band', () => {
  expect(draw(scale, { mode: 'position', octaves: 1, anchor: 0 })).toContain('opacity=".14"');
});

test('octave mode draws one compact path, ignoring the window entirely', () => {
  const body = draw(scale, { mode: 'octaves', octaves: 2, anchor: 0 });
  expect(body).not.toContain('opacity=".14"');
  // The path runs frets 8–13 from the root on the low E string: past the
  // 5–9 window at one end, and starting well after it at the other.
  expect(body).toContain('fret 13"');
  // Nothing is drawn at the nut: no scale note there, and no root to ghost.
  expect(body).not.toContain('fret 0"');
});

test('other roots render as dashed, clickable starting points', () => {
  const body = draw(scale, { mode: 'octaves', octaves: 2, anchor: 0 });
  expect(body).toContain('stroke-dasharray="3 2.5"');
  expect(body).toContain('Start the shape from C, string');
  // The ghosts are reachable by keyboard, like every other dot.
  expect(body).toMatch(/class="dot svelte-\w+ ghost"/);
});

test('a barred chord draws the bar and says so to a screen reader', () => {
  const body = draw(chord, { mode: 'position', octaves: 1, anchor: 0 }, { startFret: 1, width: 5 });
  expect(body).toContain(', barred"');
  expect(body).toContain('rx="13"');
});

// ---- the left-handed neck (TICKET-040) ---------------------------------------------

type NeckProps = {
  showWindow?: boolean; selection?: NeckSelection; muted?: number[]; barre?: Barre;
  cells?: string[]; ghosts?: string[]; lines?: { from: string; to: string }[]; badge?: string;
};

/** The same neck in one orientation, every pitch class with a dot to draw where `cells` asks. */
const drawNeck = (lefty: boolean, { cells = [], ghosts = [], barre, badge = '', showWindow = false, ...rest }: NeckProps = {}) => {
  const dots = new Map<number, Dot>(
    Array.from({ length: 12 }, (_, pc) => [pc, { label: 'N', name: 'N', role: 'note', colors: ['red'], faded: false, badge }]),
  );
  return render(Fretboard, {
    props: {
      tuning, dots, win, lefty, showWindow, cells: new Set(cells), barre: barre ?? null,
      ghosts: new Map(ghosts.map((cell, i) => [cell, i])),
      onCenter: () => {}, onPlayNote: () => {}, onPickRoot: () => {}, ...rest,
    },
  }).body;
};

/** The opening tags of `name` whose text contains `having`. */
const tags = (body: string, name: string, having: string) =>
  (body.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? []).filter((tag) => tag.includes(having));
const num = (tag: string, attribute: string) => Number(tag.match(new RegExp(` ${attribute}="([^"]*)"`))![1]);
const nums = (found: string[], attribute: string) => found.map((tag) => num(tag, attribute));

/** The frets, by the x of their numbers, that lie inside a rect. */
const fretsIn = (body: string, rect: string) =>
  nums(tags(body, 'text', 'fretnum'), 'x').flatMap((x, fret) =>
    x > num(rect, 'x') && x < num(rect, 'x') + num(rect, 'width') ? [fret] : []);

const WIDTH = 1214;
const mirrored = (xs: number[]) => xs.map((x) => WIDTH - x);

test('lefty puts fret 0 rightmost and fret 24 leftmost, without mirroring the text', () => {
  const body = drawNeck(true, { showWindow: true });
  const xs = nums(tags(body, 'text', 'fretnum'), 'x');
  expect(xs).toHaveLength(25);
  expect(xs).toEqual([...xs].sort((a, b) => b - a));
  expect([xs[0], xs[24]]).toEqual([1168, 64]);
  expect(body).not.toContain('scale(-1');
  expect(body).not.toContain('scaleX(-1');
});

test('lefty mirrors the board, the inlays, the strings and the click zones', () => {
  const [right, left] = [drawNeck(false), drawNeck(true)];
  const [wood] = tags(left, 'rect', 'url(#wood)');
  expect([num(wood, 'x'), num(wood, 'width')]).toEqual([41, 1150]);
  expect(fretsIn(left, wood)).toHaveLength(25);

  const inlays = (body: string) => nums(tags(body, 'circle', 'var(--inlay)'), 'cx');
  expect(inlays(right)).toHaveLength(12);
  expect(inlays(left)).toEqual(mirrored(inlays(right)));

  const strings = (body: string, end: string) => nums(tags(body, 'line', 'var(--string)'), end);
  for (const end of ['x1', 'x2']) {
    strings(left, end).forEach((x, s) => expect(x).toBeCloseTo(WIDTH - strings(right, end)[s]));
  }
  // The strings keep their order from top to bottom.
  expect(strings(left, 'y1')).toEqual(strings(right, 'y1'));

  const zones = tags(left, 'rect', 'fretzone');
  expect(zones.map((zone) => fretsIn(left, zone))).toEqual(zones.map((_, fret) => [fret]));
});

test('lefty keeps the thick line between frets 0 and 1, and every wire on the nut side of its fret', () => {
  const body = drawNeck(true);
  const wires = tags(body, 'line', 'var(--wire)');
  const frets = nums(tags(body, 'text', 'fretnum'), 'x');
  expect(wires).toHaveLength(24);
  wires.forEach((wire, i) => {
    expect(num(wire, 'x1')).toBe((frets[i] + frets[i + 1]) / 2);
    expect(num(wire, 'x2')).toBe(num(wire, 'x1'));
  });
  expect(nums(wires, 'stroke-width')).toEqual([4, ...Array(23).fill(2)]);
});

test('lefty writes the open-string names right of the nut, running away from it', () => {
  const body = drawNeck(true);
  const names = tags(body, 'text', 'edge');
  const [wood] = tags(body, 'rect', 'url(#wood)');
  expect(names).toHaveLength(6);
  for (const name of names) {
    expect(name).toContain('text-anchor="start"');
    expect(num(name, 'x')).toBeGreaterThan(num(wood, 'x') + num(wood, 'width'));
    expect(num(name, 'x')).toBeLessThan(WIDTH);
  }
});

test.each([false, true])('the window band and the marquee cover the same frets (lefty: %s)', (lefty) => {
  const body = drawNeck(lefty, {
    showWindow: true, selection: { fromString: 1, toString: 3, fromFret: 2, toFret: 6 },
  });
  expect(fretsIn(body, tags(body, 'rect', 'opacity=".14"')[0])).toEqual([5, 6, 7, 8, 9]);
  const [marquee] = tags(body, 'rect', 'marquee');
  expect(fretsIn(body, marquee)).toEqual([2, 3, 4, 5, 6]);
  expect([num(marquee, 'y'), num(marquee, 'height')]).toEqual([90, 102]);
});

test('lefty mirrors the barre, the muted ×, the ghosts and the guide-tone lines', () => {
  const props: NeckProps = {
    barre: { fret: 3, from: 0, to: 5 }, muted: [0], ghosts: ['2:7'], lines: [{ from: '1:3', to: '2:9' }],
  };
  const [right, left] = [drawNeck(false, props), drawNeck(true, props)];
  const barre = (body: string) => num(tags(body, 'rect', 'opacity=".3"')[0], 'x') + 13;
  const mute = (body: string) => num(tags(body, 'text', 'mute')[0], 'x');
  const ghost = (body: string) => num(tags(body, 'circle', 'stroke-dasharray')[0], 'cx');
  const guide = (body: string) => {
    const [line] = tags(body, 'line', 'guide');
    return [num(line, 'x1'), num(line, 'x2')];
  };
  const places = (body: string) => [barre(body), mute(body), ghost(body), ...guide(body)];
  expect(places(right)).toEqual([184, 46, 368, 184, 460]);
  expect(places(left)).toEqual(mirrored(places(right)));
});

test.each([false, true])('a badge sits on the right of its dot (lefty: %s)', (lefty) => {
  const body = drawNeck(lefty, { cells: ['2:7'], badge: '1' });
  const dot = lefty ? WIDTH - 368 : 368;
  expect(num(tags(body, 'text', 'lbl')[0], 'x')).toBe(dot);
  expect(num(tags(body, 'text', 'badge')[0], 'x')).toBe(dot + 13);
  const [pill] = tags(body, 'rect', 'rx="7"');
  expect(num(pill, 'x') + num(pill, 'width') / 2).toBe(dot + 13);
});

test('lefty puts the edges of the window band and the marquee on cell boundaries', () => {
  const body = drawNeck(true, {
    showWindow: true, selection: { fromString: 0, toString: 5, fromFret: 0, toFret: 24 },
  });
  const [band] = tags(body, 'rect', 'opacity=".14"');
  const [marquee] = tags(body, 'rect', 'marquee');
  // Frets 5–9: from the far side of fret 9 to the nut side of fret 5.
  expect([num(band, 'x'), num(band, 'width')]).toEqual([731, 230]);
  // The whole neck, as wide as the board itself.
  expect([num(marquee, 'x'), num(marquee, 'width')]).toEqual([41, 1150]);
});

test('lefty mirrors every part of every note dot, open strings included', () => {
  const cells = tuning.strings.flatMap((_, s) => Array.from({ length: 25 }, (_, f) => `${s}:${f}`));
  const [right, left] = [drawNeck(false, { cells }), drawNeck(true, { cells })];
  const at = (body: string, name: string, attribute: string) => nums(tags(body, name, `${attribute}="`), attribute);
  expect(tags(left, 'g', 'role="button"')).toHaveLength(150);
  expect(at(left, 'circle', 'cx')).toEqual(mirrored(at(right, 'circle', 'cx')));
  expect(nums(tags(left, 'text', 'lbl'), 'x')).toEqual(mirrored(nums(tags(right, 'text', 'lbl'), 'x')));
  expect(at(left, 'circle', 'cy')).toEqual(at(right, 'circle', 'cy'));
});
