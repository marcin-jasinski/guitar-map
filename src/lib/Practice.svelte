<script lang="ts">
  /**
   * The Practice tab (TICKET-039). Not a `Content` kind: settings, question and score live
   * here for as long as the tab is open, and are never saved. `quiz.ts` holds the rules.
   */
  import { onDestroy, tick, untrack } from 'svelte';
  import Fretboard from './Fretboard.svelte';
  import TuningPicker from './TuningPicker.svelte';
  import { playSequence, stopSequence } from './audio.svelte';
  import { fileSlug } from './export';
  import {
    INTERVAL_LABELS, NOTE_LABELS, answerCells, answerRound, fretRanges, newRound, nextRound,
    type Answer, type Cell, type Quiz, type Round, type Setup,
  } from './quiz';
  import { isLefty } from './store.svelte';
  import { fretMidi, fretNumber, tuningTitle, type Tuning } from './theory';
  import { cellKey, type Dot } from './view';

  let { tuning = $bindable(), quiz = 'name', rng = Math.random }: {
    tuning: Tuning;
    /** The quiz to open with. */
    quiz?: Quiz;
    /** Injected, so that a test can fix the questions. */
    rng?: () => number;
  } = $props();

  const QUIZZES: Record<Quiz, string> = { name: 'Name the note', find: 'Find the interval', hear: 'Hear the interval' };
  /** How long a right answer stays before the next question comes by itself. */
  const RIGHT_MS = 700;
  /** Seconds from the root to the second note of "Hear the interval". */
  const HEAR_GAP = 0.6;

  let round = $state.raw(untrack(() => newRound({ quiz, tuning, lastFret: 12, naturalsOnly: false }, rng)));
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  // The tuning the question was made for, so that the two always fit together.
  let asked = $derived(round.setup.tuning);
  let question = $derived(round.question);

  const pcOf = (cell: Cell) => fretMidi(asked, cell.string, cell.fret) % 12;
  function placeOf(cell: Cell) {
    const number = asked.strings.length - cell.string;
    return cell.fret === 0 ? `open string ${number}` : `string ${number} fret ${fretNumber(asked, cell.fret)}`;
  }
  const drawn = (name: string, label: string, role: string, color: string): Dot => ({
    name, label, role, colors: [color], faded: false, badge: '',
  });
  /** The full name, such as `C♯/D♭`, is wider than a dot. */
  const short = (pc: number) => NOTE_LABELS[pc].split('/')[0];

  /** What the neck and the status line show. Until the answer, neither may tell it. */
  let shown = $derived.by((): { dots: Map<number, Dot>; cells: Cell[]; message: string } => {
    const { result } = round;
    const verdict = result === 'right' ? 'Right' : 'Wrong';
    if (question.quiz === 'name') {
      const { cell } = question;
      const [pc, place] = [pcOf(cell), placeOf(cell)];
      return {
        dots: new Map([[
          pc,
          result ? drawn(NOTE_LABELS[pc], short(pc), 'answer', 'var(--c-triad)') : drawn('?', '?', 'note to name', 'var(--c-ext)'),
        ]]),
        cells: [cell],
        message: result ? `${verdict}: ${place} is ${NOTE_LABELS[pc]}.` : `Which note is ${place}?`,
      };
    }
    const hear = question.quiz === 'hear';
    if (hear && !result) return { dots: new Map(), cells: [], message: 'Which interval do you hear?' };
    const root = hear ? question.low : question.root;
    const semitones = hear ? question.midis[1] - question.midis[0] : question.semitones;
    const interval = INTERVAL_LABELS[semitones - 1];
    const rootPc = pcOf(root);
    const targetPc = (rootPc + semitones) % 12;
    const dots = new Map<number, Dot>();
    if (result) dots.set(targetPc, drawn(NOTE_LABELS[targetPc], interval, interval, 'var(--c-triad)'));
    // Second, because an 8 has the root's own note, and the root stays a root.
    dots.set(rootPc, drawn(NOTE_LABELS[rootPc], short(rootPc), 'root', 'var(--c-root)'));
    if (hear) {
      return {
        dots,
        cells: [root, question.high],
        message: `${verdict}: the interval is ${interval}, from ${NOTE_LABELS[rootPc]} to ${NOTE_LABELS[targetPc]}.`,
      };
    }
    return {
      dots,
      cells: result ? [root, ...answerCells(asked, root, semitones, round.setup.lastFret)] : [root],
      message:
        result ? `${verdict}: the ${interval} of ${NOTE_LABELS[rootPc]} is ${NOTE_LABELS[targetPc]}.`
        : rootPicked ? `That is the root. Pick another cell. Find the ${interval}.`
        : `Find the ${interval}. The root is ${NOTE_LABELS[rootPc]}, ${placeOf(root)}.`,
    };
  });
  let title = $derived(`${QUIZZES[question.quiz]} — ${tuningTitle(asked)}`);

  /** The shown root was picked, which is no answer (TICKET-039, decision D03 of phase 5). */
  let rootPicked = $state(false);
  /** The selects of "Find the interval". Strings by number, 1 being the highest. */
  let stringNumber = $state(1);
  let fret = $state(0);
  let stringSelect = $state<HTMLSelectElement>();
  let nextButton = $state<HTMLButtonElement>();
  /** Where the focus goes after Next: the button of the last answer that counted, or the string select. */
  let answered: HTMLElement | undefined;

  /**
   * Plays the two notes of "Hear the interval"; the other quizzes are silent. A run, not `playNote`,
   * because a run can be cut: `App.svelte` does so when the tab is left (TICKET-039).
   */
  function replay() {
    if (question.quiz !== 'hear') return;
    const { midis } = question;
    playSequence(() => ({ midis, gap: HEAR_GAP, closes: false }), () => false);
  }

  /** Every new question comes through here, so the timer and the sound of an old one never reach it. */
  function ask(next: Round) {
    clearTimeout(timer);
    stopSequence();
    round = next;
    rootPicked = false;
    // The selects keep their cell, unless the range or the tuning no longer has it.
    stringNumber = Math.min(stringNumber, next.setup.tuning.strings.length);
    fret = Math.min(fret, next.setup.lastFret);
    replay();
  }

  /** A changed setting starts over. */
  const change = (patch: Partial<Setup>) => ask(newRound({ ...round.setup, ...patch }, rng, round.question));

  /** In one update with the tuning: the old question may be on a string that is gone. */
  function setTuning(next: Tuning) {
    tuning = next;
    ask(nextRound(round, rng, next));
  }

  async function answer(given: Answer, focusAfter?: HTMLElement) {
    if (round.result) return;
    const judged = answerRound(round, given);
    if (!judged.result) {
      rootPicked = true;
      return;
    }
    answered = focusAfter;
    round = judged;
    if (round.result === 'right') {
      timer = setTimeout(() => ask(nextRound(round, rng)), RIGHT_MS);
    } else {
      await tick();
      nextButton?.focus({ preventScroll: true });
    }
  }

  /** On the neck or by "Check". The neck goes on beyond the range, where a click is no answer (decision D04 of phase 5). */
  function pickCell(string: number, fret: number) {
    if (question.quiz === 'find' && fret <= round.setup.lastFret) answer({ string, fret }, stringSelect);
  }

  function next() {
    ask(nextRound(round, rng));
    answered?.focus({ preventScroll: true });
  }

  /** The focus moves between the answers and Next, so a held Enter would press one after the other. */
  const ignoreHeld = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.repeat) e.preventDefault();
  };

  /** R replays. Enter is Next also when the focus has left the button, unless it is on another control. */
  function onkeydown(e: KeyboardEvent) {
    if (e.repeat) return;
    const isOn = (controls: string) => e.target instanceof Element && !!e.target.closest(controls);
    if (e.key === 'r' || e.key === 'R') {
      // Ctrl+R and Cmd+R reload the page, and a select or an input takes the letter itself.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !isOn('select, input')) replay();
      return;
    }
    if (e.key !== 'Enter' || round.result !== 'wrong' || isOn('button, select, input, summary, a')) return;
    // Or the same press would go on to click the answer button that gets the focus.
    e.preventDefault();
    next();
  }
</script>

<svelte:window {onkeydown} />

<aside>
  <h3>Quiz</h3>
  <div class="seg" role="group" aria-label="Quiz">
    {#each Object.entries(QUIZZES) as [id, name]}
      <button
        aria-pressed={round.setup.quiz === id}
        onclick={() => round.setup.quiz !== id && change({ quiz: id as Quiz })}>{name}</button
      >
    {/each}
  </div>

  <h3>Fret range</h3>
  <div class="seg" role="group" aria-label="Fret range">
    {#each fretRanges(asked) as last}
      <button
        aria-pressed={round.setup.lastFret === last}
        onclick={() => round.setup.lastFret !== last && change({ lastFret: last })}>{fretNumber(asked, 0)}–{fretNumber(asked, last)}</button
      >
    {/each}
  </div>
  {#if question.quiz === 'name'}
    <label class="check">
      <input
        type="checkbox"
        checked={round.setup.naturalsOnly}
        onchange={(e) => change({ naturalsOnly: e.currentTarget.checked })}
      />
      Natural notes only
    </label>
  {/if}

  <TuningPicker bind:tuning={() => tuning, setTuning} />
</aside>

<section>
  <h2>{QUIZZES[question.quiz]}</h2>
  <!-- The dots are silent: their sound would give the answer away. -->
  <Fretboard
    tuning={asked}
    dots={shown.dots}
    cells={new Set(shown.cells.map((c) => cellKey(c.string, c.fret)))}
    ghosts={new Map()}
    barre={null}
    showWindow={question.quiz === 'find'}
    win={{ startFret: 0, width: round.setup.lastFret + 1 }}
    lefty={isLefty()}
    exportTitle={title}
    exportName={fileSlug(title)}
    onCenter={() => {}}
    onPlayNote={() => {}}
    onPickRoot={() => {}}
    onPickCell={pickCell}
  />
  <div class="quiz">
    <div class="line">
      {#if question.quiz === 'hear'}
        <button title="Play the two notes again (R)" onkeydown={ignoreHeld} onclick={replay}>Replay</button>
      {/if}
      <p role="status">{shown.message}</p>
      {#if round.result === 'wrong'}
        <button bind:this={nextButton} onkeydown={ignoreHeld} onclick={next}>Next</button>
      {/if}
    </div>
    <!-- Never disabled: a disabled button loses the focus. -->
    {#if question.quiz === 'name'}
      <div class="notes" role="group" aria-label="Your answer">
        {#each NOTE_LABELS as label, note}
          <button onkeydown={ignoreHeld} onclick={(e) => answer(note, e.currentTarget)}>{label}</button>
        {/each}
      </div>
    {:else if question.quiz === 'hear'}
      <div class="notes" role="group" aria-label="Your answer">
        {#each INTERVAL_LABELS as label, i}
          <button onkeydown={ignoreHeld} onclick={(e) => answer(i + 1, e.currentTarget)}>{label}</button>
        {/each}
      </div>
    {:else}
      <div class="cell" role="group" aria-label="Your answer">
        <label>
          String
          <select bind:this={stringSelect} bind:value={stringNumber}>
            {#each asked.strings as _, i}<option value={i + 1}>{i + 1}</option>{/each}
          </select>
        </label>
        <label>
          Fret
          <select bind:value={fret}>
            {#each { length: round.setup.lastFret + 1 } as _, f}<option value={f}>{fretNumber(asked, f)}</option>{/each}
          </select>
        </label>
        <button onkeydown={ignoreHeld} onclick={() => pickCell(asked.strings.length - stringNumber, fret)}>Check</button>
      </div>
    {/if}
    <p class="score">Score: {round.score.correct} / {round.score.total} · Streak: {round.score.streak}</p>
  </div>
</section>

<style>
  /* Component-scoped, so they mirror App.svelte's panel shell for this tab. */
  aside { background: var(--panel); border: 1px solid var(--hair); border-radius: 12px; padding: 14px; }
  section { min-width: 0; }
  section h2 { font-size: 1rem; margin: 0 0 10px; font-family: var(--font-mono); }
  .seg { display: flex; gap: 4px; margin-top: 6px; }
  .seg button { flex: 1; }
  .check { display: flex; align-items: center; gap: 7px; margin-top: 8px; font-size: 0.82rem; }

  /* As high as the Next button, so that its coming never moves the answers. */
  .line { display: flex; align-items: center; gap: 12px; min-height: 34px; margin-top: 10px; }
  .line p { margin: 0; }
  .notes { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; max-width: 560px; margin-top: 8px; }
  .notes button { padding: 9px 2px; }
  .cell { display: flex; align-items: center; gap: 12px; margin-top: 8px; font-size: 0.82rem; }
  .cell label { display: flex; align-items: center; gap: 6px; }
  .cell select { width: auto; margin-top: 0; }
  .score { font-family: var(--font-mono); font-size: 0.82rem; margin: 12px 0 0; }

  /* Paper keeps the heading and the neck (TICKET-035). */
  @media print { aside, .quiz { display: none; } }
</style>
