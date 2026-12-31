<script lang="ts">
  /** Preset picker + custom tuning builder (spec §5). Validation warns, never blocks. */
  import {
    PRESET_TUNINGS,
    ROOTS,
    autoLabel,
    instrumentFor,
    midiOf,
    pitchFromMidi,
    tuningWarnings,
    withCapo,
    type Pitch,
    type Tuning,
  } from './theory';
  import { collectTuning, isLefty, setLefty, store } from './store.svelte';

  let { tuning = $bindable() }: { tuning: Tuning } = $props();

  let name = $state('');
  let saved = $state('');
  let all = $derived([...PRESET_TUNINGS, ...store.customTunings]);
  // An empty group is left out (TICKET-043).
  let groups = $derived(
    [
      { label: 'Guitar', tunings: PRESET_TUNINGS.filter((t) => instrumentFor(t) === 'guitar') },
      { label: 'Bass', tunings: PRESET_TUNINGS.filter((t) => instrumentFor(t) === 'bass') },
      { label: 'Yours', tunings: store.customTunings },
    ].filter((g) => g.tunings.length),
  );
  let warnings = $derived(tuningWarnings(tuning));
  let label = $derived(tuning.name || autoLabel(tuning));

  // Highest string first, so the list reads the same way round as the neck.
  // Numbered from the high string down, matching the fretboard (TICKET-032 §1).
  let rows = $derived(
    tuning.strings
      .map((pitch, index) => ({ pitch, index, number: tuning.strings.length - index }))
      .reverse(),
  );

  // The capo stays on through every change of the strings (TICKET-041).
  const set = (strings: Pitch[]) => {
    saved = '';
    tuning = withCapo({ name: undefined, strings }, tuning.capo);
  };

  function edit(i: number, patch: Partial<Pitch>) {
    set(tuning.strings.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  }

  /** Extra strings go on the bottom, a fourth down — the way 7- and 8-strings
   *  actually extend (B below E, F♯ below B). Change the dropdowns for anything else. */
  function addString() {
    set([pitchFromMidi(Math.max(0, midiOf(tuning.strings[0]) - 5)), ...tuning.strings]);
  }

  function save() {
    const named = { ...$state.snapshot(tuning), name: name.trim() || autoLabel(tuning) };
    const stored = collectTuning(named);
    tuning = named;
    name = '';
    saved = stored
      ? `Saved as “${named.name}” — it is in the tuning list now.`
      : 'Those strings are already a built-in tuning, so nothing was added.';
  }
</script>

<h3>Tuning</h3>
<select
  aria-label="Tuning preset"
  value={label}
  onchange={(e) => {
    const found = all.find((t) => (t.name || autoLabel(t)) === e.currentTarget.value);
    if (found) tuning = withCapo(structuredClone($state.snapshot(found)), tuning.capo);
  }}
>
  {#each groups as { label, tunings }}
    <optgroup {label}>
      {#each tunings as t}
        {@const n = t.name || autoLabel(t)}
        <option value={n}>{n} — {autoLabel(t)}</option>
      {/each}
    </optgroup>
  {/each}
  {#if !all.some((t) => (t.name || autoLabel(t)) === label)}
    <option value={label}>{label} (unsaved)</option>
  {/if}
</select>

<div class="row capo">
  <label for="capo">Capo</label>
  <select
    id="capo"
    value={String(tuning.capo ?? 0)}
    onchange={(e) => (tuning = withCapo(tuning, Number(e.currentTarget.value)))}
  >
    <option value="0">None</option>
    {#each { length: 11 } as _, i}<option value={String(i + 1)}>{i + 1}</option>{/each}
  </select>
</div>

<label class="check">
  <input type="checkbox" checked={isLefty()} onchange={(e) => setLefty(e.currentTarget.checked)} />
  Left-handed neck
</label>

<details>
  <summary>Customise strings ({tuning.strings.length})</summary>

  <div class="strings">
    <span></span>
    <span class="head">note</span>
    <span class="head">octave</span>
    <span></span>

    {#each rows as { pitch, index, number } (index)}
      <span class="num">{number}</span>
      <select
        aria-label="String {number} note"
        value={pitch.note}
        onchange={(e) => edit(index, { note: e.currentTarget.value })}
      >
        {#each ROOTS as n}<option value={n}>{n}</option>{/each}
      </select>
      <select
        aria-label="String {number} octave"
        value={String(pitch.octave)}
        onchange={(e) => edit(index, { octave: Number(e.currentTarget.value) })}
      >
        {#each { length: 9 } as _, o}<option value={String(o)}>{o}</option>{/each}
      </select>
      <button
        class="x" aria-label="Remove string {number}"
        disabled={tuning.strings.length <= 4}
        onclick={() => set(tuning.strings.filter((_, k) => k !== index))}>×</button
      >
    {/each}
  </div>

  <p class="note">Pitch is note + octave — middle C is C4, so standard low E is E2.</p>

  <div class="row">
    <button onclick={addString} disabled={tuning.strings.length >= 8}>+ Add lower string</button>
  </div>

  {#each warnings as w}
    <p class="warn" role="status">⚠ {w}</p>
  {/each}

  <div class="row">
    <input bind:value={name} placeholder={autoLabel(tuning)} aria-label="Tuning name" />
    <button onclick={save}>Save tuning</button>
  </div>
  {#if saved}<p class="saved" role="status">{saved}</p>{/if}
</details>

<style>
  .strings {
    display: grid;
    grid-template-columns: 1.1em 1fr 3.6em 1.9em;
    gap: 6px;
    align-items: center;
    margin-top: 8px;
  }
  .strings select { width: 100%; margin: 0; }
  .num { color: var(--muted); font-size: 0.75rem; }
  .head {
    color: var(--muted);
    font-size: 0.66rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .note { color: var(--muted); font-size: 0.72rem; margin: 8px 0 0; line-height: 1.35; }
  .saved { color: var(--c-triad); font-size: 0.72rem; margin: 8px 0 0; line-height: 1.35; }
  .row input { flex: 1; min-width: 0; }
  .capo { font-size: 0.82rem; }
  .check { display: flex; align-items: center; gap: 7px; margin-top: 8px; font-size: 0.82rem; }
</style>
