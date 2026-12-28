<script lang="ts">
  /**
   * The Practice tab (TICKET-039). Not a `Content` kind: settings, question and score live
   * here for as long as the tab is open, and are never saved. `quiz.ts` holds the rules.
   */
  import { onDestroy, tick, untrack } from 'svelte';
  import Fretboard from './Fretboard.svelte';
  import TuningPicker from './TuningPicker.svelte';
  import { fileSlug } from './export';
  import { FRET_RANGES, NOTE_LABELS, answerRound, newRound, nextRound, type Question, type Round, type Setup } from './quiz';
  import { autoLabel, fretMidi, type Tuning } from './theory';
  import { cellKey, type Dot } from './view';

  let { tuning = $bindable(), rng = Math.random }: {
    tuning: Tuning;
    /** Injected, so that a test can fix the questions. */
    rng?: () => number;
  } = $props();

  const TITLE = 'Name the note';
  /** How long a right answer stays before the next question comes by itself. */
  const RIGHT_MS = 700;

  let round = $state.raw(untrack(() => newRound({ quiz: 'name', tuning, lastFret: 12, naturalsOnly: false }, rng)));
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  // The tuning the question was made for, so that the two always fit together.
  let asked = $derived(round.setup.tuning);
  let cell = $derived((round.question as Extract<Question, { quiz: 'name' }>).cell);
  let pc = $derived(fretMidi(asked, cell.string, cell.fret) % 12);
  let place = $derived.by(() => {
    const number = asked.strings.length - cell.string;
    return cell.fret === 0 ? `open string ${number}` : `string ${number} fret ${cell.fret}`;
  });
  // Until the answer, nothing on the neck may tell the note.
  let dot = $derived<Dot>({
    ...(round.result
      ? // The full name, such as `C♯/D♭`, is wider than a dot.
        { name: NOTE_LABELS[pc], label: NOTE_LABELS[pc].split('/')[0], role: 'answer', colors: ['var(--c-triad)'] }
      : { name: '?', label: '?', role: 'note to name', colors: ['var(--c-ext)'] }),
    faded: false,
    badge: '',
  });
  let message = $derived(
    round.result === 'right' ? `Right: ${place} is ${NOTE_LABELS[pc]}.`
    : round.result === 'wrong' ? `Wrong: ${place} is ${NOTE_LABELS[pc]}.`
    : `Which note is ${place}?`,
  );
  let title = $derived(`${TITLE} — ${asked.name || autoLabel(asked)}`);

  let nextButton = $state<HTMLButtonElement>();
  /** The button of the last answer that counted: where the focus goes back to after Next. */
  let answered: HTMLButtonElement | undefined;

  /** Every new question comes through here, so none is ever cut short by the timer of an old one. */
  function ask(next: Round) {
    clearTimeout(timer);
    round = next;
  }

  /** A changed setting starts over. */
  const change = (patch: Partial<Setup>) => ask(newRound({ ...round.setup, ...patch }, rng, round.question));

  /** In one update with the tuning: the old question may be on a string that is gone. */
  function setTuning(next: Tuning) {
    tuning = next;
    ask(nextRound(round, rng, next));
  }

  async function answer(note: number, button: HTMLButtonElement) {
    if (round.result) return;
    answered = button;
    round = answerRound(round, note);
    if (round.result === 'right') {
      timer = setTimeout(() => ask(nextRound(round, rng)), RIGHT_MS);
    } else {
      await tick();
      nextButton?.focus({ preventScroll: true });
    }
  }

  function next() {
    ask(nextRound(round, rng));
    answered?.focus({ preventScroll: true });
  }

  /** The focus moves between the answers and Next, so a held Enter would press one after the other. */
  const ignoreHeld = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.repeat) e.preventDefault();
  };

  /** Enter is Next also when the focus has left the button, unless it is on another control. */
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.repeat || round.result !== 'wrong') return;
    if (e.target instanceof Element && e.target.closest('button, select, input, summary, a')) return;
    // Or the same press would go on to click the answer button that gets the focus.
    e.preventDefault();
    next();
  }
</script>

<svelte:window {onkeydown} />

<aside>
  <h3>Fret range</h3>
  <div class="seg" role="group" aria-label="Fret range">
    {#each FRET_RANGES as last}
      <button
        aria-pressed={round.setup.lastFret === last}
        onclick={() => round.setup.lastFret !== last && change({ lastFret: last })}>0–{last}</button
      >
    {/each}
  </div>
  <label class="check">
    <input
      type="checkbox"
      checked={round.setup.naturalsOnly}
      onchange={(e) => change({ naturalsOnly: e.currentTarget.checked })}
    />
    Natural notes only
  </label>

  <TuningPicker bind:tuning={() => tuning, setTuning} />
</aside>

<section>
  <h2>{TITLE}</h2>
  <!-- The dot is silent: its sound would give the answer away. -->
  <Fretboard
    tuning={asked}
    dots={new Map([[pc, dot]])}
    cells={new Set([cellKey(cell.string, cell.fret)])}
    ghosts={new Map()}
    barre={null}
    showWindow={false}
    win={{ startFret: 0, width: round.setup.lastFret + 1 }}
    exportTitle={title}
    exportName={fileSlug(title)}
    onCenter={() => {}}
    onPlayNote={() => {}}
    onPickRoot={() => {}}
    onPickCell={() => {}}
  />
  <div class="quiz">
    <div class="line">
      <p role="status">{message}</p>
      {#if round.result === 'wrong'}
        <button bind:this={nextButton} onkeydown={ignoreHeld} onclick={next}>Next</button>
      {/if}
    </div>
    <!-- Never disabled: a disabled button loses the focus. -->
    <div class="notes" role="group" aria-label="Your answer">
      {#each NOTE_LABELS as label, note}
        <button onkeydown={ignoreHeld} onclick={(e) => answer(note, e.currentTarget)}>{label}</button>
      {/each}
    </div>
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
  .score { font-family: var(--font-mono); font-size: 0.82rem; margin: 12px 0 0; }

  /* Paper keeps the heading and the neck (TICKET-035). */
  @media print { aside, .quiz { display: none; } }
</style>
