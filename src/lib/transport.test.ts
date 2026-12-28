import { expect, test } from 'vitest';
import { commitBpm, planLap, type Lap } from './transport';

const plan = (lengths: (number | undefined)[], opts: Partial<Parameters<typeof planLap>[0]> = {}) =>
  planLap({ chords: lengths.map((beats) => ({ beats })), bpm: 100, beatsPerBar: 4, countIn: false, ...opts });
const strums = (lap: Lap) => lap.events.filter((e) => e.chord !== undefined);
const strumBeats = (lap: Lap) => strums(lap).map((e) => [e.chord, e.beat]);
const accents = (lap: Lap) => lap.events.filter((e) => e.accent).map((e) => e.beat);

test('at 100 BPM a 4-beat chord lasts 2.4 s', () => {
  const lap = plan([4, 4]);
  expect(lap.events.map((e) => e.beat)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  lap.events.forEach((e, i) => expect(e.time).toBeCloseTo(i * 0.6));
  expect(strumBeats(lap)).toEqual([[0, 1], [1, 5]]);
  expect(strums(lap)[1].time).toBeCloseTo(2.4);
  expect(lap.duration).toBeCloseTo(4.8);
});

test('a chord is strummed again every bar length while it lasts', () => {
  expect(strumBeats(plan([8]))).toEqual([[0, 1], [0, 5]]);
  expect(strumBeats(plan([6]))).toEqual([[0, 1], [0, 5]]);
  expect(strumBeats(plan([3]))).toEqual([[0, 1]]);
});

test('strums count from the start of their chord, not of the bar', () => {
  expect(strumBeats(plan([2, 6]))).toEqual([[0, 1], [1, 3], [1, 7]]);
});

test('accents fall on beat 1 of each bar, counted from the start of the lap', () => {
  expect(accents(plan([9], { beatsPerBar: 3 }))).toEqual([1, 4, 7]);
  // Chords starting on beats 3 and 8, inside a bar, do not restart the bar.
  expect(accents(plan([2, 5, 2], { beatsPerBar: 3 }))).toEqual([1, 4, 7]);
  expect(accents(plan([12], { beatsPerBar: 6 }))).toEqual([1, 7]);
});

test('a count-in adds one bar before the first chord', () => {
  for (const beatsPerBar of [2, 3, 4, 6] as const) {
    const plain = plan([4, 3], { beatsPerBar });
    const lap = plan([4, 3], { beatsPerBar, countIn: true });
    const bar = beatsPerBar * 0.6;
    const lead = lap.events.slice(0, beatsPerBar);
    const rest = lap.events.slice(beatsPerBar);

    expect(lead.map((e) => e.beat)).toEqual(lead.map((_, i) => i + 1 - beatsPerBar));
    expect(lead.map((e) => e.accent)).toEqual(lead.map((_, i) => i === 0));
    lead.forEach((e, i) => {
      expect(e.time).toBeCloseTo(i * 0.6);
      expect(e).not.toHaveProperty('chord');
    });
    expect(rest).toHaveLength(plain.events.length);
    rest.forEach((e, i) => {
      // toEqual, not toMatchObject: a count-in must not add a strum or a ring to any later beat.
      expect(e).toEqual({ ...plain.events[i], time: expect.closeTo(plain.events[i].time + bar) });
    });
    expect(lap.duration).toBeCloseTo(plain.duration + bar);
  }
});

test('a strum rings until the next strum or the end of its chord, at most 4 s', () => {
  const rings = (lap: Lap) => strums(lap).map((e) => e.ring);
  const [first, second, third] = rings(plan([6, 1]));
  expect(first).toBeCloseTo(2.4);
  expect(second).toBeCloseTo(1.2);
  expect(third).toBeCloseTo(0.6);
  expect(rings(plan([4], { bpm: 40 }))).toEqual([4]);
});

test('only a beat with a strum has a chord and a ring', () => {
  for (const e of plan([6, 3], { countIn: true }).events) {
    expect('ring' in e).toBe('chord' in e);
  }
  // Beats 2 to 4 of a bar-long chord carry neither.
  for (const e of plan([4]).events.slice(1)) {
    expect(Object.keys(e).sort()).toEqual(['accent', 'beat', 'time']);
  }
});

test('a chord without beats lasts 4 beats in every meter', () => {
  const lap = plan([undefined, undefined], { beatsPerBar: 3 });
  expect(strumBeats(lap)).toEqual([[0, 1], [0, 4], [1, 5], [1, 8]]);
  expect(accents(lap)).toEqual([1, 4, 7]);
  expect(lap.duration).toBeCloseTo(4.8);
});

test('no chords give an empty lap, even with a count-in', () => {
  expect(plan([])).toEqual({ events: [], duration: 0 });
  expect(plan([], { countIn: true })).toEqual({ events: [], duration: 0 });
});

test('a typed tempo is rounded and kept within 40–240', () => {
  const cases: [string, number][] = [
    ['300', 240], ['240', 240], ['1', 40], ['40', 40], ['0', 40], ['-5', 40], ['99.5', 100], ['99.4', 99], ['120', 120],
  ];
  for (const [text, bpm] of cases) expect(commitBpm(text, 77), text).toBe(bpm);
});

test('a tempo field without a number returns to the last tempo', () => {
  for (const text of ['', ' ', '-']) expect(commitBpm(text, 77)).toBe(77);
});
