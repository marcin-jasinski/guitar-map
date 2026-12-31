import { describe, expect, test } from 'vitest';
import {
  answerCells,
  answerRound,
  checkAnswer,
  FRET_RANGES,
  fretRanges,
  INTERVAL_LABELS,
  intervalsFrom,
  newRound,
  nextRound,
  NOTE_LABELS,
  type Cell,
  type Question,
  type Quiz,
  type Round,
  type Setup,
} from './quiz';
import { fretMidi, PRESET_TUNINGS, type Tuning } from './theory';

const standard = PRESET_TUNINGS.find((t) => t.name === 'Standard')!;
const bass: Tuning = {
  strings: [
    { note: 'E', octave: 1 },
    { note: 'A', octave: 1 },
    { note: 'D', octave: 2 },
    { note: 'G', octave: 2 },
  ],
};
const oneString: Tuning = { strings: [{ note: 'E', octave: 2 }] };
const TUNINGS: [string, Tuning][] = [
  ['standard', standard],
  ['DADGAD', PRESET_TUNINGS.find((t) => t.name === 'DADGAD')!],
  ['4-string', bass],
  ['8-string', { strings: [{ note: 'F♯', octave: 1 }, ...PRESET_TUNINGS.find((t) => t.name === '7-string standard')!.strings] }],
  ['one-string', oneString],
];

/** A small linear congruential generator, so that a failure repeats. */
function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
}
const RNGS: [string, () => () => number][] = [
  ['seeded', () => seeded(39)],
  ['always 0', () => () => 0],
  ['just below 1', () => () => 1 - Number.EPSILON / 2],
];

const setup = (quiz: Quiz, more: Partial<Setup> = {}): Setup => ({
  quiz,
  tuning: standard,
  lastFret: 12,
  naturalsOnly: false,
  ...more,
});
const roundOf = (question: Question, more: Partial<Setup> = {}): Round => ({
  setup: setup(question.quiz, more),
  question,
  result: null,
  score: { correct: 2, total: 3, streak: 2 },
});
const at = (string: number, fret: number): Cell => ({ string, fret });
const midi = (tuning: Tuning, c: Cell) => fretMidi(tuning, c.string, c.fret);

/** 500 questions in a row, each made from the one before. */
function questions(s: Setup, rng: () => number): Question[] {
  const rounds = [newRound(s, rng)];
  while (rounds.length < 500) rounds.push(nextRound(rounds.at(-1)!, rng));
  return rounds.map((r) => r.question);
}

/** What makes two questions the same: the cell, the root and interval, or the two pitches. */
const identity = (q: Question) =>
  JSON.stringify(q.quiz === 'name' ? q.cell : q.quiz === 'find' ? [q.root, q.semitones] : q.midis);

const COMBINATIONS = TUNINGS.flatMap(([name, tuning]) =>
  FRET_RANGES.flatMap((lastFret) => RNGS.map(([rngName, rng]) => ({ name, tuning, lastFret, rngName, rng }))),
);

describe('500 questions (TICKET-039)', () => {
  test('the ranges are frets 0–4, 0–12 and 0–24', () => {
    expect(FRET_RANGES).toEqual([4, 12, 24]);
  });

  describe.each(COMBINATIONS)('$name, frets 0–$lastFret, rng $rngName', ({ tuning, lastFret, rng }) => {
    const inRange = (c: Cell) => c.string in tuning.strings && c.fret >= 0 && c.fret <= lastFret;

    test.each<[Quiz, boolean]>([
      ['name', false],
      ['name', true],
      ['find', false],
      ['hear', false],
    ])('%s, naturals only: %s', (quiz, naturalsOnly) => {
      const asked = questions(setup(quiz, { tuning, lastFret, naturalsOnly }), rng());

      expect(asked).toHaveLength(500);
      expect(asked.filter((q, i) => i && identity(q) === identity(asked[i - 1]))).toEqual([]);
      const bad = asked.filter((q) => {
        if (q.quiz === 'name') {
          const natural = [0, 2, 4, 5, 7, 9, 11].includes(midi(tuning, q.cell) % 12);
          return !inRange(q.cell) || (naturalsOnly && !natural);
        }
        if (q.quiz === 'find') {
          const cells = answerCells(tuning, q.root, q.semitones, lastFret);
          const rootShown = cells.some((c) => c.string === q.root.string && c.fret === q.root.fret);
          const known = q.semitones >= 1 && q.semitones <= 12;
          return !inRange(q.root) || !known || !cells.length || !cells.every(inRange) || rootShown;
        }
        const [low, high] = [midi(tuning, q.low), midi(tuning, q.high)];
        const heard = q.midis[0] === low && q.midis[1] === high;
        return !inRange(q.low) || !inRange(q.high) || !heard || high - low < 1 || high - low > 12;
      });
      expect(bad).toEqual([]);
    });
  });

  test('ask for every note and every interval', () => {
    const names = questions(setup('name'), seeded(1)).map((q) => q.quiz === 'name' && midi(standard, q.cell) % 12);
    const finds = questions(setup('find'), seeded(1)).map((q) => q.quiz === 'find' && q.semitones);
    const hears = questions(setup('hear'), seeded(1)).map((q) => q.quiz === 'hear' && q.midis[1] - q.midis[0]);
    for (const asked of [names, finds, hears]) expect(new Set(asked).size).toBe(12);
  });
});

describe('answers and score (TICKET-039)', () => {
  // String 4 fret 1 is C4 in standard tuning.
  const nameC = roundOf({ quiz: 'name', cell: at(4, 1) });

  test('a right answer adds to correct, total and streak', () => {
    expect(answerRound(nameC, 0)).toMatchObject({ result: 'right', score: { correct: 3, total: 4, streak: 3 } });
  });

  test('a wrong answer adds to total only and ends the streak', () => {
    expect(answerRound(nameC, 1)).toMatchObject({ result: 'wrong', score: { correct: 2, total: 4, streak: 0 } });
  });

  test('only the first answer counts', () => {
    const wrong = answerRound(nameC, 1);
    expect(answerRound(wrong, 0)).toBe(wrong);
    const right = answerRound(nameC, 0);
    expect(answerRound(right, 0)).toBe(right);
    expect(answerRound(right, 1)).toBe(right);
  });

  test('a new round starts at zero, and the next one keeps the score and opens a new question', () => {
    expect(newRound(setup('name'), seeded(1))).toMatchObject({
      result: null,
      score: { correct: 0, total: 0, streak: 0 },
    });
    const answered = answerRound(nameC, 0);
    const next = nextRound(answered, seeded(1));
    expect(next).toMatchObject({ result: null, score: answered.score });
    expect(next.question).not.toEqual(nameC.question);
  });

  test.each<Quiz>(['name', 'find', 'hear'])('%s goes on in a tuning with fewer strings', (quiz) => {
    // Just below 1 picks the highest string, which the bass does not have.
    const first = newRound(setup(quiz), () => 1 - Number.EPSILON / 2);
    const next = nextRound(first, () => 0, bass);
    expect(next.setup).toEqual({ ...first.setup, tuning: bass });
    expect(next.question).toEqual(newRound(next.setup, () => 0).question);
  });

  test('any octave of the target is right in "Find the interval"', () => {
    // The ♭3 of A (string 1 open) is C: string 1 fret 3, string 0 fret 8, string 4 fret 1 and so on.
    const round = roundOf({ quiz: 'find', root: at(1, 0), semitones: 3 });
    for (const c of [at(1, 3), at(0, 8), at(2, 10), at(3, 5), at(4, 1), at(5, 8)]) {
      expect(answerRound(round, c).result).toBe('right');
    }
    expect(answerRound(round, at(1, 4)).result).toBe('wrong');
  });

  test('"Hear the interval" is answered in semitones', () => {
    // E2 to E3.
    const round = roundOf({ quiz: 'hear', low: at(0, 0), high: at(2, 2), midis: [40, 52] });
    expect(answerRound(round, 12).result).toBe('right');
    expect(answerRound(round, 11).result).toBe('wrong');
  });
});

describe('the shown root (TICKET-039, D03)', () => {
  const root = at(1, 3); // a C, in standard tuning and on the bass

  test.each([12, 4])('is no answer for %i semitones, and a right answer after it scores', (semitones) => {
    const round = roundOf({ quiz: 'find', root, semitones });
    expect(checkAnswer(round, { ...root })).toBe('shown');
    const after = answerRound(round, { ...root });
    expect(after).toBe(round);
    const [cell] = answerCells(standard, root, semitones, 12);
    expect(answerRound(after, cell)).toMatchObject({ result: 'right', score: { correct: 3, total: 4, streak: 3 } });
  });

  test('changes nothing once the question is answered', () => {
    const answered = answerRound(roundOf({ quiz: 'find', root, semitones: 12 }), at(0, 0));
    expect(answerRound(answered, root)).toBe(answered);
  });

  test('for 8, a unison on another string and an octave are both right', () => {
    const round = roundOf({ quiz: 'find', root, semitones: 12 });
    expect(checkAnswer(round, at(0, 8))).toBe('right');
    expect(checkAnswer(round, at(3, 5))).toBe('right');
  });

  test('8 is not on offer where the root is the only cell with its note', () => {
    expect(intervalsFrom(bass, root, 4)).not.toContain(12);
    expect(intervalsFrom(bass, root, 12)).toContain(12);
  });

  test('one string at frets 0–4 still gives questions, never 8', () => {
    const asked = questions(setup('find', { tuning: oneString, lastFret: 4 }), seeded(5));
    expect(asked.filter((q) => q.quiz === 'find' && q.semitones === 12)).toEqual([]);
  });
});

test('the 12 note labels go by pitch class, the 12 interval labels by semitones (TICKET-039)', () => {
  expect(NOTE_LABELS).toEqual(['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B']);
  expect(INTERVAL_LABELS).toEqual(['♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7', '8']);
});

describe('what the check accepts (TICKET-039)', () => {
  test.each(TUNINGS)('%s: every question asked has an answer that is judged right', (_, tuning) => {
    for (const lastFret of FRET_RANGES) {
      for (const quiz of ['name', 'find', 'hear'] as const) {
        const s = setup(quiz, { tuning, lastFret });
        const unanswerable = questions(s, seeded(7)).filter((q) => {
          const round: Round = { ...roundOf(q), setup: s };
          if (q.quiz === 'find') {
            const cells = answerCells(tuning, q.root, q.semitones, lastFret);
            return !cells.length || !cells.every((c) => checkAnswer(round, c) === 'right');
          }
          return [...Array(13).keys()].filter((n) => checkAnswer(round, n) === 'right').length !== 1;
        });
        expect(unanswerable).toEqual([]);
      }
    }
  });

  test('"Find the interval" takes exactly the cells in range with the note of the target, but for the root', () => {
    const root = at(1, 3); // C3, midi 48
    for (let semitones = 1; semitones <= 12; semitones++) {
      const round = roundOf({ quiz: 'find', root, semitones });
      for (let string = 0; string < 6; string++) {
        for (let fret = 0; fret <= 12; fret++) {
          const isRoot = string === root.string && fret === root.fret;
          const fits = midi(standard, at(string, fret)) % 12 === (48 + semitones) % 12;
          expect(checkAnswer(round, at(string, fret))).toBe(isRoot ? 'shown' : fits ? 'right' : 'wrong');
        }
      }
    }
  });

  test('the two pitches heard do not repeat after a change of tuning', () => {
    // The same low strings, so an rng of 0 would pick the same two pitches again.
    const changed: Tuning = { strings: [...standard.strings.slice(0, 5), { note: 'D', octave: 4 }] };
    const first = newRound(setup('hear'), () => 0);
    const next = nextRound(first, () => 0, changed);
    expect(identity(next.question)).not.toBe(identity(first.question));
  });
});

describe('the ranges with a capo (TICKET-041)', () => {
  const capo = (n: number): Tuning => ({ ...standard, capo: n });
  const QUIZZES: Quiz[] = ['name', 'find', 'hear'];
  /** The highest fret a question shows, plays or takes as an answer. */
  const highest = (q: Question, { tuning, lastFret }: Setup) => {
    const cells =
      q.quiz === 'name' ? [q.cell]
      : q.quiz === 'hear' ? [q.low, q.high]
      : [q.root, ...answerCells(tuning, q.root, q.semitones, lastFret)];
    return Math.max(...cells.map((c) => c.fret));
  };

  test('the third range is the whole neck', () => {
    expect(fretRanges(standard)).toEqual([4, 12, 24]);
    expect(fretRanges(capo(5))).toEqual([4, 12, 19]);
    expect(fretRanges(capo(11))).toEqual([4, 12, 13]);
  });

  test.each(QUIZZES)('%s stays on the whole neck when the capo changes, and keeps the score', (quiz) => {
    let round = answerRound(newRound(setup(quiz, { lastFret: 24 }), seeded(41)), -1);
    const { score } = round;
    expect(score.total).toBe(1);
    for (const [tuning, last] of [[capo(5), 19], [capo(11), 13], [capo(5), 19], [standard, 24]] as const) {
      round = nextRound(round, seeded(41), tuning);
      expect(round).toMatchObject({ setup: { tuning, lastFret: last }, result: null, score });
    }
  });

  test.each([4, 12])('the range 0–%i stays as it is', (lastFret) => {
    const round = nextRound(newRound(setup('name', { lastFret }), seeded(41)), seeded(41), capo(11));
    expect(round.setup.lastFret).toBe(lastFret);
    expect(nextRound(round, seeded(41), standard).setup.lastFret).toBe(lastFret);
  });

  test.each(QUIZZES)('%s asks up to the last fret and never beyond it, from the first question after the change', (quiz) => {
    const before = newRound(setup(quiz, { lastFret: 24 }), () => 1 - Number.EPSILON / 2);
    const rng = seeded(41);
    const firsts = Array.from({ length: 300 }, () => nextRound(before, rng, capo(5)));
    const asked = [...firsts.map((r) => r.question), ...questions(firsts[0].setup, rng)];
    expect(Math.max(...asked.map((q) => highest(q, firsts[0].setup)))).toBe(19);
  });
});
