/**
 * The three practice quizzes (TICKET-039): makes the questions, checks the answers and
 * keeps the score. Pure: chance comes in as `rng`, which gives numbers from 0 up to but
 * not including 1, like `Math.random`.
 */
import { fretMidi, lastFret, LAST_FRET, type Tuning } from './theory';

/** Name the note, find the interval, hear the interval. */
export type Quiz = 'name' | 'find' | 'hear';

/** `string` 0 is the lowest. */
export type Cell = { string: number; fret: number };

/** `lastFret`: the range is frets 0 to this one. `naturalsOnly` concerns "Name the note" alone. */
export type Setup = { quiz: Quiz; tuning: Tuning; lastFret: number; naturalsOnly: boolean };

/** `midis` are the pitches of `low` and `high`, so that two questions compare across a tuning change. */
export type Question =
  | { quiz: 'name'; cell: Cell }
  | { quiz: 'find'; root: Cell; semitones: number }
  | { quiz: 'hear'; low: Cell; high: Cell; midis: [low: number, high: number] };

/** A pitch class for "Name the note", a cell for "Find the interval", semitones for "Hear the interval". */
export type Answer = number | Cell;

export type Score = { correct: number; total: number; streak: number };

/** One question and the score so far. `result` is `null` while the question is open. */
export type Round = {
  setup: Setup;
  question: Question;
  result: 'right' | 'wrong' | null;
  score: Score;
};

/** The last fret of each range on offer without a capo. */
export const FRET_RANGES = [4, 12, LAST_FRET];

/** The last fret of each range on offer in a tuning. The third is the whole neck, which a capo shortens (TICKET-041). */
export const fretRanges = (tuning: Tuning) => FRET_RANGES.map((last) => Math.min(last, lastFret(tuning)));

/** The note buttons, by pitch class. */
export const NOTE_LABELS = ['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B'];

/** The interval buttons, from 1 semitone up: the label of `n` semitones is at `n - 1`. */
export const INTERVAL_LABELS = ['♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7', '8'];

const SEMITONES = INTERVAL_LABELS.map((_, i) => i + 1);

const midiAt = (tuning: Tuning, { string, fret }: Cell) => fretMidi(tuning, string, fret);
const pcAt = (tuning: Tuning, cell: Cell) => midiAt(tuning, cell) % 12;
const isNatural = (pc: number) => NOTE_LABELS[pc].length === 1;
const sameCell = (a: Cell, b: Cell) => a.string === b.string && a.fret === b.fret;

const cellsIn = (tuning: Tuning, lastFret: number): Cell[] =>
  tuning.strings.flatMap((_, string) => Array.from({ length: lastFret + 1 }, (_, fret) => ({ string, fret })));

const pick = <T>(items: T[], rng: () => number): T => items[Math.floor(rng() * items.length)];

/**
 * The right cells of "Find the interval": any octave of the target in range, but never the
 * shown root itself, which would answer `8` (TICKET-039, decision D03 of phase 5).
 */
export function answerCells(tuning: Tuning, root: Cell, semitones: number, lastFret: number): Cell[] {
  const target = (midiAt(tuning, root) + semitones) % 12;
  return cellsIn(tuning, lastFret).filter((c) => pcAt(tuning, c) === target && !sameCell(c, root));
}

/** The intervals, in semitones, that have a right cell in range from this root. */
export const intervalsFrom = (tuning: Tuning, root: Cell, lastFret: number): number[] =>
  SEMITONES.filter((semitones) => answerCells(tuning, root, semitones, lastFret).length);

function nameQuestion({ tuning, lastFret, naturalsOnly }: Setup, rng: () => number, last?: Question): Question {
  const cells = cellsIn(tuning, lastFret).filter(
    (c) =>
      (!naturalsOnly || isNatural(pcAt(tuning, c))) && !(last?.quiz === 'name' && sameCell(c, last.cell)),
  );
  return { quiz: 'name', cell: pick(cells, rng) };
}

/** Even one string has other notes within 4 frets, so every root keeps an interval besides the last one. */
function findQuestion({ tuning, lastFret }: Setup, rng: () => number, last?: Question): Question {
  const root = pick(cellsIn(tuning, lastFret), rng);
  const used = last?.quiz === 'find' && sameCell(root, last.root) ? last.semitones : null;
  const semitones = pick(intervalsFrom(tuning, root, lastFret).filter((iv) => iv !== used), rng);
  return { quiz: 'find', root, semitones };
}

function hearQuestion({ tuning, lastFret }: Setup, rng: () => number, last?: Question): Question {
  const cells = cellsIn(tuning, lastFret);
  const pitches = new Set(cells.map((c) => midiAt(tuning, c)));
  const [lastLow, lastHigh] = last?.quiz === 'hear' ? last.midis : [];
  const highsOver = (low: number) =>
    SEMITONES.map((iv) => low + iv).filter((m) => pitches.has(m) && !(low === lastLow && m === lastHigh));

  const low = pick(cells.filter((c) => highsOver(midiAt(tuning, c)).length), rng);
  const lowMidi = midiAt(tuning, low);
  const highMidi = pick(highsOver(lowMidi), rng);
  const high = pick(cells.filter((c) => midiAt(tuning, c) === highMidi), rng);
  return { quiz: 'hear', low, high, midis: [lowMidi, highMidi] };
}

const QUESTIONS = { name: nameQuestion, find: findQuestion, hear: hearQuestion };

/** A first question with the score at zero, never the same as `last`. */
export const newRound = (setup: Setup, rng: () => number, last?: Question): Round => ({
  setup,
  question: QUESTIONS[setup.quiz](setup, rng, last),
  result: null,
  score: { correct: 0, total: 0, streak: 0 },
});

/** The next question with the score kept, also after a change of tuning, where the whole neck stays the whole neck. */
export function nextRound({ setup, question, score }: Round, rng: () => number, tuning = setup.tuning): Round {
  const whole = setup.lastFret === lastFret(setup.tuning);
  const next = { ...setup, tuning, lastFret: whole ? lastFret(tuning) : setup.lastFret };
  return { ...newRound(next, rng, question), score };
}

/** `'shown'`: the player picked the root that "Find the interval" shows, which is not an answer. */
export function checkAnswer({ setup, question }: Round, answer: Answer): 'right' | 'wrong' | 'shown' {
  const { tuning, lastFret } = setup;
  let right: boolean;
  if (typeof answer === 'number') {
    right =
      (question.quiz === 'name' && answer === pcAt(tuning, question.cell)) ||
      (question.quiz === 'hear' && answer === question.midis[1] - question.midis[0]);
  } else {
    if (question.quiz === 'find' && sameCell(answer, question.root)) return 'shown';
    right =
      question.quiz === 'find' &&
      answerCells(tuning, question.root, question.semitones, lastFret).some((c) => sameCell(c, answer));
  }
  return right ? 'right' : 'wrong';
}

/** The round after an answer. Only the first one counts, and the shown root is none: both return `round` itself. */
export function answerRound(round: Round, answer: Answer): Round {
  if (round.result) return round;
  const result = checkAnswer(round, answer);
  if (result === 'shown') return round;
  const { correct, total, streak } = round.score;
  const score =
    result === 'right'
      ? { correct: correct + 1, total: total + 1, streak: streak + 1 }
      : { correct, total: total + 1, streak: 0 };
  return { ...round, result, score };
}
