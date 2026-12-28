<script lang="ts">
  /** The chord names that fit the frets of the Identify tab, each opening on the Chord tab (TICKET-036). */
  import { fretMidis, identifyFrets, type Match } from './identify';
  import type { Content } from './store.svelte';
  import { chordSymbol, pitchFromMidi, type Tuning } from './theory';

  let {
    tuning, frets, onOpen,
  }: { tuning: Tuning; frets: (number | null)[]; onOpen: (c: Content) => void } = $props();

  let matches = $derived(identifyFrets(tuning, frets));
  let best = $derived(matches[0]);
  /** Each different note once, low to high. */
  let notes = $derived([
    ...new Set(fretMidis(tuning, frets).sort((a, b) => a - b).map((midi) => pitchFromMidi(midi).note)),
  ]);
</script>

{#snippet name(m: Match)}{chordSymbol(m.root, m.type, m.bass)}{m.omits.length ? ' (no 5th)' : ''}{/snippet}
{#snippet open({ root, type, bass }: Match)}
  <button
    aria-label="Open in Chord tab: {chordSymbol(root, type, bass)}"
    onclick={() => onOpen({ kind: 'chord', slots: [{ root, type, bass }] })}>Open in Chord tab</button
  >
{/snippet}

{#if best}
  <div class="best"><strong>{@render name(best)}</strong>{@render open(best)}</div>
  {#if matches.length > 1}
    <div class="also">
      <h3 id="also-names">Also</h3>
      <ul aria-labelledby="also-names">
        {#each matches.slice(1) as m}
          <li><span>{@render name(m)}</span>{@render open(m)}</li>
        {/each}
      </ul>
    </div>
  {/if}
{:else if notes.length < 3}
  <p class="muted">Add at least three different notes</p>
{:else}
  <p class="notes">{notes.join(' ')}</p>
  <p class="muted">No common chord name fits</p>
{/if}

<style>
  .best { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; margin-top: 10px; }
  .best strong { font-size: 1.8rem; line-height: 1.2; }
  .notes { margin: 10px 0 0; }
  ul { display: flex; flex-wrap: wrap; gap: 6px 20px; list-style: none; margin: 6px 0 0; padding: 0; }
  li { display: flex; align-items: center; gap: 8px; }

  /* On paper only the best name stays: the printed heading holds just the frets. */
  @media print {
    button, .also, p { display: none; }
  }
</style>
