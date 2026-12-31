<script lang="ts">
  /**
   * The chord-progression tab (spec §4): a left rail of numerals read top to
   * bottom, and a whole-neck view of the current chord's tones. No position
   * window, no octave view — a soloist over changes wants every
   * occurrence, not a box (§4.4). The app-global label/display/audio controls are
   * simply not rendered here, so other tabs find them untouched (§4.2).
   */
  import Favorites from './Favorites.svelte';
  import Fretboard from './Fretboard.svelte';
  import TuningPicker from './TuningPicker.svelte';
  import { audioStatus, playNote, playProgression, stopSequence, strum } from './audio.svelte';
  import { fileSlug } from './export';
  import { CHORD_GROUPS, ROOTS, chordSymbol, fretMidi, shapeRoot, tuningTitle, type Tuning } from './theory';
  import {
    describeContent,
    favoriteName,
    isLefty,
    store,
    type Content,
    type Favorite,
    type ProgressionContent,
  } from './store.svelte';
  import {
    ALL_LAYERS,
    BEATS_PER_BAR,
    DEFAULT_BEATS,
    DEFAULT_BEATS_PER_BAR,
    DEFAULT_BPM,
    MAX_BEATS,
    MAX_BPM,
    MIN_BPM,
    PRESET_PROGRESSIONS,
    PROG_CAP,
    SUPPORTED_SUFFIXES,
    awkwardTransitions,
    chordCandidates,
    chordRoot,
    chordSymbolOf,
    guideCells,
    guideVoices,
    inferParent,
    keyShift,
    numeralOf,
    parseChord,
    progressionDots,
    shiftPins,
    solveChain,
    voicingReadout,
    type BeatsPerBar,
    type Chord,
    type Layers,
    type Preset,
    type Tonality,
  } from './progression';
  import { commitBpm, planLap } from './transport';
  import { board, inSelection, type NeckSelection } from './view';

  let {
    content = $bindable(),
    tuning = $bindable(),
    snapshot,
    onLoad,
    onBridge,
  }: {
    content: Content;
    tuning: Tuning;
    snapshot: () => Omit<Favorite, 'id' | 'name'>;
    onLoad: (f: Favorite) => void;
    onBridge: (c: Content) => void;
  } = $props();
  // Only rendered when the active tab is the progression, so the cast always holds.
  let prog = $derived(content as ProgressionContent);

  // The rail's Saved group — the same favorites list, filtered to progressions (§7).
  let savedProgs = $derived(store.favorites.filter((f) => f.content.kind === 'progression'));

  // The five neck layers, session-only — a way of looking is not a thing to own,
  // so they are never saved and reset on each session (§4.2, §6).
  let layers = $state<Layers>({ ...ALL_LAYERS });

  // The window is ignored in whole mode, but board()/Fretboard still want one.
  const WIN = { startFret: 0, width: 5 };
  const noop = () => {};

  let current = $derived(prog.chords[prog.step]);
  // The next chord wraps; on a one-chord progression there is none, so the three
  // forward layers draw nothing (§4.3, §4.6).
  let nextChord = $derived(prog.chords.length > 1 ? prog.chords[(prog.step + 1) % prog.chords.length] : undefined);
  let advice = $derived(inferParent(prog));
  // The exported image and the printed page show one chord, so their title names that chord, unlike the heading.
  let exportTitle = $derived.by(() => {
    const tuningPart = tuningTitle(tuning);
    return advice && current
      ? `${chordSymbolOf(prog.key, current)} (${numeralOf(prog.key, current)}) — parent: ${advice.name} — ${tuningPart}`
      : `${describeContent(content)} — ${tuningPart}`;
  });
  let swaps = $derived(advice?.exceptions.get(prog.step) ?? []);
  let dots = $derived(progressionDots(prog.key, current, nextChord, advice, prog.step, layers));

  // The voicing chain — never drawn as a shape, only read out; it is the frame
  // the guide-tone line hangs on (§5).
  let voicings = $derived(solveChain(prog, tuning));
  let currentVoicing = $derived(voicings[prog.step]);
  let cands = $derived(current ? chordCandidates(tuning, prog.key, current) : []);
  const sameFrets = (a: (number | null)[], b: (number | null)[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  let shapeIndex = $derived(currentVoicing ? cands.findIndex((c) => sameFrets(c, currentVoicing.frets)) : -1);
  let awkward = $derived(awkwardTransitions(prog, tuning, voicings));
  // Kept on the chord but not used: the pin no longer plays it (TICKET-032 §5).
  let ignoredPins = $derived(prog.chords.filter((ch, i) => ch.pin && !voicings[i].pinned));

  // Two guide-tone lines from this voicing's guide voices to the next's (§6). None
  // on a one-chord progression, and none when the line layer is off.
  let lines = $derived.by(() => {
    if (!layers.line || !nextChord || !current || !currentVoicing) return [];
    const from = guideCells(tuning, currentVoicing.frets, guideVoices(prog.key, current));
    const to = guideCells(tuning, voicings[(prog.step + 1) % prog.chords.length].frets, guideVoices(prog.key, nextChord));
    const out: { from: string; to: string }[] = [];
    for (let k = 0; k < Math.min(from.length, to.length); k++) {
      if (from[k] && to[k]) out.push({ from: from[k]!, to: to[k]! });
    }
    return out;
  });
  // §4.7: reuse board()'s 'whole' branch verbatim — it lights every cell whose
  // pitch class is in `dots`. The window is ignored in whole mode.
  let neck = $derived(
    board(tuning, WIN, content, dots, { mode: 'whole', octaves: 1, anchor: 0 }),
  );
  // Session-only, like the layers: a dragged region of neck is a way of looking.
  // This tab draws the whole neck, so it is where isolating a box helps most.
  let selection = $state<NeckSelection | null>(null);
  let cells = $derived(new Set([...neck.cells].filter((k) => inSelection(selection, k))));

  const midisOf = (frets: (number | null)[]) => frets.flatMap((f, s) => (f === null ? [] : [fretMidi(tuning, s, f)]));

  let loop = $state(false);
  // Ways of practising, so session-only like `loop` (TICKET-033).
  let click = $state(false);
  let countIn = $state(false);
  let chordsOn = $state(true);
  let bpm = $derived(prog.bpm ?? DEFAULT_BPM);
  let beatsPerBar = $derived(prog.beatsPerBar ?? DEFAULT_BEATS_PER_BAR);
  /** Read afresh for each lap, so an edit made while playing is heard from the next one (TICKET-033). */
  const nextLap = (countIn: boolean) => ({
    ...planLap({
      chords: prog.chords,
      bpm,
      beatsPerBar,
      countIn,
    }),
    midis: voicings.map((v) => midisOf(v.frets)),
  });
  /** One button both starts playback and, while it sounds, stops it. */
  function play() {
    if (audioStatus.sequencing) return stopSequence();
    let first = countIn;
    playProgression(
      () => {
        const lap = nextLap(first);
        first = false;
        return lap;
      },
      () => ({ loop, click, chords: chordsOn }),
      (i) => {
        // The progression may have been shortened since this lap was planned.
        if (i < prog.chords.length) prog.step = i;
      },
    );
  }

  /** A progression loaded over a progression keeps this component mounted, so its
   *  own region has to be cleared here (TICKET-032 §2). `App` calls this for every
   *  view it loads, favorite or link (TICKET-034), and stops playback itself. It also
   *  calls it when the capo changes, and then playback goes on (TICKET-041). */
  export function reset() {
    selection = null;
  }

  /** Stepping wraps — the progression is a loop (§4.3). */
  function nudge(d: number) {
    const n = prog.chords.length;
    if (!n) return;
    prog.step = (((prog.step + d) % n) + n) % n;
  }

  function addChord() {
    if (prog.chords.length >= PROG_CAP) return;
    prog.chords = [...prog.chords, { degree: 1, quality: 'major' } satisfies Chord];
    prog.step = prog.chords.length - 1;
  }

  // ---- bridges to other tabs (TICKET-027) --------------------------------------
  // "Play this chord" is per-chord → Chord tab, stripped of context (§8).
  const playChord = (ch: Chord) => onBridge({ kind: 'chord', slots: [{ root: chordRoot(prog.key, ch), type: ch.quality }] });
  // "Solo on <parent>" is progression-level → Scale tab. The label reads the modal
  // name but the content stores the real SCALES key (§8) — `advice.scaleKey` already is it.
  const soloParent = () => advice && onBridge({ kind: 'scale', root: prog.key.root, scale: advice.scaleKey, degree: null });

  /** Loading a preset keeps the current root and switches only the tonality (§2). */
  function loadPreset(p: Preset) {
    prog.key.tonality = p.tonality;
    prog.chords = structuredClone(p.chords);
    prog.step = 0;
  }

  // ---- editor (TICKET-023) ------------------------------------------------------
  let editing = $state(false);
  let symbolInput = $state('');
  let warn = $state('');
  let pinWarn = $state('');

  // ---- override stepper & key transposition (TICKET-024) ------------------------
  const setPin = (frets: (number | null)[]) =>
    (prog.chords = prog.chords.map((ch, k) => (k === prog.step ? { ...ch, pin: [...frets] } : ch)));
  const clearPin = () => (prog.chords = prog.chords.map((ch, k) => (k === prog.step ? { ...ch, pin: undefined } : ch)));

  function stepShape(d: number) {
    if (!cands.length) return;
    const i = shapeIndex < 0 ? 0 : shapeIndex;
    setPin(cands[Math.max(0, Math.min(cands.length - 1, i + d))]);
  }

  /** Changing the root transposes pinned overrides by the nearest signed interval;
   *  ones that can't survive drop with a soft note (§5). */
  function changeRoot(next: string) {
    const dropped = shiftPins(prog, keyShift(prog.key.root, next), tuning);
    prog.key.root = next;
    pinWarn = dropped.length
      ? `Overrides on ${dropped.map((i) => chordSymbolOf(prog.key, prog.chords[i])).join(', ')} reverted to auto — they couldn't move with the key.`
      : '';
  }

  function move(i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= prog.chords.length) return;
    const chords = [...prog.chords];
    [chords[i], chords[j]] = [chords[j], chords[i]]; // a pin rides with its chord
    prog.chords = chords;
    if (prog.step === i) prog.step = j;
    else if (prog.step === j) prog.step = i;
  }

  function remove(i: number) {
    prog.chords = prog.chords.filter((_, k) => k !== i);
    if (prog.step >= prog.chords.length) prog.step = Math.max(0, prog.chords.length - 1);
  }

  /** Editing a chord clears only that chord's pin (§5); reorder/remove keep it. */
  const edit = (i: number, patch: Partial<Chord>) =>
    (prog.chords = prog.chords.map((ch, k) => (k === i ? { ...ch, ...patch, pin: undefined } : ch)));

  /** Not through `edit`: the length leaves the shape alone, so the pin stays (§5, TICKET-033). */
  const setBeats = (i: number, beats: number) =>
    (prog.chords = prog.chords.map((ch, k) => (k === i ? { ...ch, beats: beats === DEFAULT_BEATS ? undefined : beats } : ch)));

  function addBySymbol() {
    const ch = parseChord(prog.key, symbolInput);
    if (!ch) {
      warn = `"${symbolInput.trim()}" isn't supported. Try a root plus one of: ${SUPPORTED_SUFFIXES}.`;
      return;
    }
    if (prog.chords.length >= PROG_CAP) return;
    prog.chords = [...prog.chords, ch];
    prog.step = prog.chords.length - 1;
    symbolInput = '';
    warn = '';
  }
</script>

<!-- ↑ ↓ step; they preventDefault so a step doesn't also scroll the rail (§4.3),
     and keep the shipped INPUT/SELECT/TEXTAREA guard so editor fields keep theirs. -->
<svelte:window
  onkeydown={(e) => {
    if (e.target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowUp') { e.preventDefault(); nudge(-1); }
    if (e.key === 'ArrowDown') { e.preventDefault(); nudge(1); }
  }}
/>

<aside>
  <h3>Load</h3>
  <!-- One picker, two labelled groups — they load differently (§7). -->
  <select
    aria-label="Load a progression"
    value=""
    onchange={(e) => {
      const v = e.currentTarget.value;
      if (v.startsWith('preset:')) {
        const p = PRESET_PROGRESSIONS.find((x) => x.name === v.slice(7));
        if (p) loadPreset(p);
      } else if (v.startsWith('saved:')) {
        const f = savedProgs.find((x) => x.id === v.slice(6));
        if (f) onLoad(f);
      }
      e.currentTarget.value = '';
    }}
  >
    <option value="" disabled>Load a progression…</option>
    <optgroup label="Presets">
      {#each PRESET_PROGRESSIONS as p}<option value={'preset:' + p.name}>{p.name}</option>{/each}
    </optgroup>
    {#if savedProgs.length}
      <optgroup label="Saved">
        {#each savedProgs as f}<option value={'saved:' + f.id}>{f.name}</option>{/each}
      </optgroup>
    {/if}
  </select>

  <h3>Progression</h3>
  <ol class="rail">
    {#each prog.chords as ch, i}
      <li>
        <div class="entryrow">
          <button class="entry" class:on={i === prog.step} onclick={() => (prog.step = i)}>
            <b>{numeralOf(prog.key, ch)}</b>
            <span>{chordSymbolOf(prog.key, ch)}</span>
            {#if tuning.capo}<span>{chordSymbol(shapeRoot(chordRoot(prog.key, ch), tuning.capo), ch.quality)} shape</span>{/if}
            {#if ch.beats && ch.beats !== DEFAULT_BEATS}<span>{ch.beats} {ch.beats === 1 ? 'beat' : 'beats'}</span>{/if}
            {#if advice?.labels[i]}<em>{advice.labels[i]}</em>{/if}
          </button>
          <!-- A bridge, not a speaker: ▶ is playback, so the glyph says "goes somewhere". -->
          <button class="x play" onclick={() => playChord(ch)} aria-label="Open {chordSymbolOf(prog.key, ch)} in the Chord tab">↗</button>
        </div>
        {#if editing}
          <div class="edit">
            <select value={ch.degree} onchange={(e) => edit(i, { degree: +e.currentTarget.value })} aria-label="Degree">
              {#each [1, 2, 3, 4, 5, 6, 7] as d}<option value={d}>{d}</option>{/each}
            </select>
            <select
              value={ch.alter ?? 0}
              onchange={(e) => edit(i, { alter: +e.currentTarget.value === 0 ? undefined : (+e.currentTarget.value as -1 | 1) })}
              aria-label="Accidental"
            >
              <option value={-1}>♭</option><option value={0}>♮</option><option value={1}>♯</option>
            </select>
            <select value={ch.quality} onchange={(e) => edit(i, { quality: e.currentTarget.value as Chord['quality'] })} aria-label="Quality">
              {#each CHORD_GROUPS as { label, types }}
                <optgroup {label}>
                  {#each types as q}<option value={q}>{q}</option>{/each}
                </optgroup>
              {/each}
            </select>
            <select
              value={ch.of?.degree ?? 0}
              onchange={(e) => edit(i, { of: +e.currentTarget.value ? { degree: +e.currentTarget.value } : undefined })}
              aria-label="Secondary target"
            >
              <option value={0}>/—</option>
              {#each [1, 2, 3, 4, 5, 6, 7] as d}<option value={d}>/{d}</option>{/each}
            </select>
            <select value={ch.beats ?? DEFAULT_BEATS} onchange={(e) => setBeats(i, +e.currentTarget.value)} aria-label="Beats" title="Beats">
              {#each { length: MAX_BEATS } as _, n}<option value={n + 1}>{n + 1}</option>{/each}
            </select>
            <button class="x" onclick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
            <button class="x" onclick={() => move(i, 1)} disabled={i === prog.chords.length - 1} aria-label="Move down">↓</button>
            <button class="x" onclick={() => remove(i)} aria-label="Remove chord">✕</button>
          </div>
        {/if}
      </li>
    {/each}
    <li>
      <button class="add" onclick={addChord} disabled={prog.chords.length >= PROG_CAP} aria-label="Add chord">
        ＋
      </button>
    </li>
  </ol>

  <div class="row">
    <button class="grow" onclick={play} disabled={!audioStatus.sequencing && !voicings.length}>{audioStatus.sequencing ? '■ Stop' : '▶ Play progression'}</button>
    <button class="x" aria-pressed={loop} onclick={() => (loop = !loop)} aria-label="Loop" title="Loop">⟳</button>
  </div>
  <div class="row toggles" role="group" aria-label="Metronome">
    <button aria-pressed={click} onclick={() => (click = !click)}>Click</button>
    <button aria-pressed={countIn} onclick={() => (countIn = !countIn)}>Count-in</button>
    <button aria-pressed={chordsOn} onclick={() => (chordsOn = !chordsOn)}>Chords</button>
  </div>
  <!-- A half-typed tempo must not reach the content, where it would cost the session, so the
       field commits on `change`. It is rewritten by hand: 300 typed at 240 changes no state. -->
  <div class="row tempo">
    <label for="bpm">BPM</label>
    <input
      id="bpm"
      class="bpm"
      type="number"
      min={MIN_BPM}
      max={MAX_BPM}
      value={bpm}
      onchange={(e) => {
        prog.bpm = commitBpm(e.currentTarget.value, bpm);
        e.currentTarget.value = String(prog.bpm);
      }}
    />
    <input
      class="slider"
      type="range"
      min={MIN_BPM}
      max={MAX_BPM}
      value={bpm}
      oninput={(e) => (prog.bpm = +e.currentTarget.value)}
      aria-label="BPM slider"
    />
  </div>
  <label class="row tempo">
    Beats per bar
    <select
      value={beatsPerBar}
      onchange={(e) => (prog.beatsPerBar = +e.currentTarget.value as BeatsPerBar)}
      aria-label="Beats per bar"
    >
      {#each BEATS_PER_BAR as n}<option value={n}>{n}</option>{/each}
    </select>
  </label>
  <button class="wide" onclick={() => (editing = !editing)}>{editing ? 'Done' : 'Edit progression'}</button>
  {#if editing}
    <div class="row">
      <input
        class="symbol"
        placeholder="Add by symbol, e.g. Dm7"
        bind:value={symbolInput}
        onkeydown={(e) => e.key === 'Enter' && addBySymbol()}
        aria-label="Add chord by symbol"
      />
      <button class="x" onclick={addBySymbol} disabled={prog.chords.length >= PROG_CAP} aria-label="Add typed chord">＋</button>
    </div>
    {#if warn}<p class="warn">{warn}</p>{/if}
  {/if}

  <h3>Key</h3>
  <div class="row">
    <select value={prog.key.root} onchange={(e) => changeRoot(e.currentTarget.value)} aria-label="Key root">
      {#each ROOTS as r}<option value={r}>{r}</option>{/each}
    </select>
  </div>
  <div class="seg" role="group" aria-label="Tonality">
    {#each ['major', 'minor'] as const as t}
      <button aria-pressed={prog.key.tonality === t} onclick={() => (prog.key.tonality = t as Tonality)}>{t}</button>
    {/each}
  </div>

  <!-- Tuning stays app-global and Favorites is the one save/load list across tabs. -->
  <TuningPicker bind:tuning />
  <Favorites {snapshot} {onLoad} />
</aside>

<section>
  <!-- The parent scale is named once, above the neck — it is constant across the
       progression (§4.2). Empty progressions run no inference (§4.6). -->
  <h2 class="parent">
    {#if advice}
      parent: {advice.name}
      <button class="solo" onclick={soloParent} aria-label="Solo on {advice.name} in the Scale tab">♪ Solo on {advice.name}</button>
    {:else}
      Add a chord to begin
    {/if}
  </h2>
  <h2 class="printed">{exportTitle}</h2>
  <Fretboard
    {tuning}
    {dots}
    {lines}
    {cells}
    bind:selection
    {exportTitle}
    exportName={fileSlug(favoriteName(snapshot()))}
    barre={null}
    ghosts={neck.ghosts}
    showWindow={false}
    win={WIN}
    lefty={isLefty()}
    onCenter={noop}
    onPlayNote={playNote}
    onPickRoot={noop}
  />

  <!-- Five independent layer toggles, none mutually exclusive — each owns a
       different visual channel (§6). Session-only. -->
  <div class="layers" role="group" aria-label="Neck layers">
    {#each [['parent', 'parent scale'], ['chord', 'chord'], ['exceptions', 'exceptions'], ['next', 'next chord'], ['line', 'guide tones']] as const as [k, name]}
      <button aria-pressed={layers[k]} onclick={() => (layers[k] = !layers[k])}>{name}</button>
    {/each}
  </div>
  <p class="hint">
    {#if prog.chords.length}
      Every occurrence of the current chord's tones over the faded parent scale. Step with ↑ ↓ or
      click a rail entry.
    {:else}
      Add a chord to begin. Nothing is wrong — an empty progression just has nothing to show yet.
    {/if}
  </p>

  <!-- The voicing is never drawn; it surfaces only as a readout, doubling as the
       override stepper (§5). -->
  {#if currentVoicing}
    <div class="voicing">
      <button class="x" onclick={() => strum(midisOf(currentVoicing.frets))} aria-label="Play {chordSymbolOf(prog.key, current)}">▶</button>
      <span class="readout">{voicingReadout(currentVoicing.frets, tuning.capo)}</span>
      <button class="x" onclick={() => stepShape(-1)} disabled={shapeIndex <= 0} aria-label="Lower voicing">◄</button>
      <span class="shape">
        {#if cands.length}Shape {(shapeIndex < 0 ? 0 : shapeIndex) + 1} of {cands.length}{/if}
        {#if currentVoicing.pinned}· pinned{/if}
      </span>
      <button class="x" onclick={() => stepShape(1)} disabled={shapeIndex >= 0 && shapeIndex >= cands.length - 1} aria-label="Higher voicing">►</button>
      {#if currentVoicing.pinned}<button class="x" onclick={clearPin}>Clear</button>{/if}
    </div>
  {/if}

  <!-- Swaps are sentences, so they sit under the neck, not in the rail (§4.2). -->
  {#if swaps.length}
    <ul class="swaps">
      {#each swaps as s}
        <li>play <b>{s.play.name}</b> instead of {s.insteadOf.name} <span class="deg">({s.interval})</span></li>
      {/each}
    </ul>
  {/if}
  {#if advice?.strained}
    <p class="warn">Over half these chords need an exception — the parent scale is a loose fit here.</p>
  {/if}
  {#if awkward.length}
    <p class="warn">
      A wide reach on this tuning: {awkward.map((i) => `${chordSymbolOf(prog.key, prog.chords[i])} → ${chordSymbolOf(prog.key, prog.chords[i + 1])}`).join(', ')}.
    </p>
  {/if}
  {#if pinWarn}<p class="warn">{pinWarn}</p>{/if}
  {#if ignoredPins.length}
    <p class="warn">
      Pinned voicing ignored on {ignoredPins.map((ch) => chordSymbolOf(prog.key, ch)).join(', ')}: it doesn't fit this tuning or key. It comes back if you undo the change.
    </p>
  {/if}
</section>

<style>
  /* Component-scoped, so they mirror App.svelte's panel shell for this tab. */
  aside { background: var(--panel); border: 1px solid var(--hair); border-radius: 12px; padding: 14px; }
  section { min-width: 0; }
  section h2 { font-size: 1rem; margin: 0 0 10px; font-family: var(--font-mono); }
  .parent { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .printed { display: none; }
  .solo { font-family: var(--font-ui); font-size: 0.74rem; padding: 3px 9px; }

  .rail { list-style: none; padding: 0; margin: 6px 0 0; display: flex; flex-direction: column; gap: 4px; }
  .entryrow { display: flex; gap: 4px; }
  .entryrow .play { flex: none; align-self: stretch; }
  .entry {
    flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 8px; text-align: left;
    border-left: 3px solid transparent;
  }
  .entry.on { border-left-color: var(--accent); background: var(--accent); color: var(--accent-ink); }
  .entry { flex-wrap: wrap; }
  .entry b { font-family: var(--font-mono); font-size: 0.9rem; min-width: 3.5em; }
  .entry span { font-size: 0.76rem; color: var(--muted); }
  .entry.on span { color: inherit; }
  .entry em { flex-basis: 100%; font-size: 0.68rem; font-style: normal; color: var(--muted); }
  .entry.on em { color: inherit; }

  .layers { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 10px; }
  .layers button { font-size: 0.72rem; padding: 4px 8px; }

  .voicing { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
  .voicing .readout { font-family: var(--font-mono); font-size: 0.9rem; letter-spacing: 0.04em; }
  .voicing .shape { font-size: 0.74rem; color: var(--muted); min-width: 8em; text-align: center; }

  .swaps { list-style: none; padding: 0; margin: 8px 0 0; font-size: 0.8rem; }
  .swaps li { margin-top: 2px; }
  .swaps b { color: var(--warn); font-family: var(--font-mono); }
  .swaps .deg { color: var(--muted); font-family: var(--font-mono); font-size: 0.74rem; }
  .add { width: 100%; color: var(--muted); }
  .wide { width: 100%; margin-top: 8px; }
  .toggles button { flex: 1; }
  .tempo { font-size: 0.82rem; }
  .tempo select { margin-top: 0; }
  .bpm { width: 5em; }
  .slider { flex: 1; min-width: 0; padding: 0; accent-color: var(--accent); }
  .symbol { flex: 1; min-width: 0; margin-top: 0; }

  .edit { display: flex; flex-wrap: wrap; gap: 3px; margin: 3px 0 2px; }
  .edit select { width: auto; flex: 1 1 auto; min-width: 0; margin-top: 0; padding: 3px 1px; font-size: 0.72rem; }
  .edit .x { padding: 3px 4px; }
  .seg { display: flex; gap: 4px; margin-top: 6px; }
  .grow { flex: 1; }
  .seg button { flex: 1; text-transform: capitalize; }
  .hint { color: var(--muted); font-size: 0.78rem; margin: 8px 0 0; }

  /* Paper keeps the neck, the swap sentences and the warnings (TICKET-035). */
  @media print {
    aside, .parent, .layers, .hint, .voicing { display: none; }
    .printed { display: block; }
  }
</style>
