<script lang="ts">
  import { onMount } from 'svelte';
  import ChordNames from './lib/ChordNames.svelte';
  import Favorites from './lib/Favorites.svelte';
  import Fretboard from './lib/Fretboard.svelte';
  import Practice from './lib/Practice.svelte';
  import Progression from './lib/Progression.svelte';
  import ScalesThatFit from './lib/ScalesThatFit.svelte';
  import TuningPicker from './lib/TuningPicker.svelte';
  import { audioStatus, playNote, playSequence, preloadAudio, setInstrument, stopSequence, strum } from './lib/audio.svelte';
  import {
    CHORD_GROUPS,
    PRESET_TUNINGS,
    ROOTS,
    SCALE_GROUPS,
    bassOptions,
    chordSymbol,
    defaultBass,
    diatonicChords,
    instrumentFor,
    fretNumber,
    lastFret,
    menuRoot,
    notePc,
    requiredTones,
    tuningTitle,
    type Tuning,
  } from './lib/theory';
  import { fileSlug } from './lib/export';
  import { defaultFrets, fitFrets, identifyFrets } from './lib/identify';
  import { DEFAULT_BPM, MAX_BPM, MIN_BPM, voicingReadout } from './lib/progression';
  import { HOME, pageAt, pageOf } from './lib/pages';
  import { takeLink } from './lib/share';
  import {
    describeContent,
    describeShape,
    describeView,
    favoriteName,
    isLefty,
    loadSession,
    saveSession,
    type ChordSlot,
    type Content,
    type Display,
    type LabelMode,
    type Snapshot,
  } from './lib/store.svelte';
  import { commitBpm } from './lib/transport';
  import {
    CHORD_COLORS,
    board,
    cellMidis,
    chordVoicing,
    chordVoicings,
    contentRoot,
    effectiveLabelMode,
    identifyDots,
    inSelection,
    noteMap,
    parseCell,
    playedPitches,
    usableAnchors,
    type NeckSelection,
  } from './lib/view';

  type Kind = Content['kind'];
  /** Practice shows no `Content`: the last content tab's view stays in `content` meanwhile (TICKET-039). */
  type Tab = Kind | 'practice';
  const DEFAULT_CONTENT: Record<Exclude<Kind, 'identify'>, Content> = {
    scale: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null },
    chord: { kind: 'chord', slots: [{ root: 'C', type: 'major' }] },
    arpeggio: { kind: 'arpeggio', root: 'C', chord: 'maj7' },
    // The hardcoded tracer bullet: I V7/V V7 I exercises the `of` field (§1).
    progression: {
      kind: 'progression',
      key: { root: 'C', tonality: 'major' },
      chords: [
        { degree: 1, quality: 'major' },
        { degree: 5, quality: 'dom7', of: { degree: 5 } },
        { degree: 5, quality: 'dom7' },
        { degree: 1, quality: 'major' },
      ],
      step: 0,
    },
  };
  const TABS: Tab[] = ['scale', 'chord', 'arpeggio', 'progression', 'identify', 'practice'];

  // Read before any state, so the first render is already the linked or restored view. A link
  // wins over the session (TICKET-034), and is out of the address bar before analytics starts.
  const link = takeLink();
  const initial = link ?? loadSession();
  // An address such as /chord opens its own tab (TICKET-046), unless a link says otherwise.
  const landing = typeof location === 'undefined' ? HOME : (pageAt(location.pathname) ?? HOME);
  let page = $state.raw(landing);
  let linkUnreadable = $state(link === null);
  let tuning = $state<Tuning>(initial?.tuning ?? structuredClone(PRESET_TUNINGS[0]));
  setInstrument(instrumentFor(initial?.tuning ?? PRESET_TUNINGS[0]));
  let tab = $state<Tab>(initial?.content.kind ?? 'scale');
  let content = $state<Content>(initial?.content ?? structuredClone(DEFAULT_CONTENT.scale));
  // Inactive tabs park their content here; the active tab's lives in `content`. Parked by
  // `content.kind`, never by `tab`: the two differ on Practice.
  const stash = $state<Partial<Record<Kind, Content>>>({});
  let win = $state(initial?.window ?? { startFret: 5, width: 5 });
  let labelMode = $state<LabelMode>(initial?.labelMode ?? 'names');
  // Default to the position: the whole neck at once is the reference view, not
  // the working one.
  let display = $state<Display>(initial?.display ?? { mode: 'position', octaves: 1, anchor: 0 });

  // A dragged region of neck, session-only: a way of looking, like the layer
  // toggles, so it is never saved and never travels with a favorite.
  let selection = $state<NeckSelection | null>(null);

  // The region belongs to the tabs that can drag one: Identify ignores it, and keeps it for them.
  let region = $derived(content.kind === 'identify' ? null : selection);

  let dots = $derived(
    content.kind === 'identify' ? identifyDots(tuning, content.frets) : noteMap(content, labelMode),
  );
  // A selection is its own way of looking: it draws from the whole neck and then
  // clips to the box, so it isn't trapped inside whatever window Show was on —
  // that window would otherwise leave only its handful of cells to select from.
  let neck = $derived(
    board(tuning, win, content, dots, region ? { mode: 'whole', octaves: 1, anchor: 0 } : display),
  );
  // Everything downstream — what is drawn *and* what is played — reads the
  // clipped set, so the selection can never show one thing and sound another.
  let cells = $derived(new Set([...neck.cells].filter((k) => inSelection(region, k))));
  let ghosts = $derived(new Map([...neck.ghosts].filter(([k]) => inSelection(region, k))));

  // A single chord steps through shapes; everything else steps through roots.
  let oneChord = $derived(content.kind === 'chord' && content.slots.length === 1);
  let slot1 = $derived(content.kind === 'chord' ? content.slots[0] : null);
  let bassPc = $derived(
    oneChord && slot1 && slot1.bass !== undefined
      ? bassOptions(slot1.root, slot1.type)[slot1.bass].pc
      : undefined,
  );
  let voicings = $derived(
    oneChord && slot1
      ? chordVoicings(tuning, dots, notePc(slot1.root), requiredTones(slot1.root, slot1.type), bassPc)
      : [],
  );
  // A bass the neck cannot put underneath the chord: there is nothing to step
  // through, so the stepper goes away and the hint says why (TICKET-029).
  let noShapes = $derived(oneChord && !selection && display.mode !== 'whole' && !voicings.length);
  let anchors = $derived(
    display.mode === 'octaves' ? usableAnchors(tuning, content, dots, display.octaves) : [],
  );
  let steps = $derived(oneChord ? voicings.length : anchors.length);
  let step = $derived(Math.max(0, Math.min(steps - 1, display.anchor)));

  let anchor = $derived(anchors[step] ?? { string: 0, fret: 0, midi: 0 });
  // Scientific pitch notation, so the readout names an actual pitch: "C3 → C5".
  let anchorOctave = $derived(Math.floor(anchor.midi / 12) - 1);
  let rootLabel = $derived(`${contentRoot(content)}${anchorOctave}`);
  let topLabel = $derived(`${contentRoot(content)}${anchorOctave + display.octaves}`);
  // Per string, low to high: the fret the shape stops it at, or null if unplayed.
  let voicingShape = $derived.by(() => {
    const frets: (number | null)[] = tuning.strings.map(() => null);
    for (const [s, f] of [...(voicings[step]?.cells ?? [])].map(parseCell)) frets[s] = f;
    return frets;
  });
  const mutedIn = (frets: (number | null)[]) => frets.flatMap((f, s) => (f === null ? [s] : []));
  let muted = $derived(
    content.kind === 'identify' ? mutedIn(content.frets)
    : oneChord && !selection && display.mode !== 'whole' ? mutedIn(voicingShape)
    : [],
  );
  let activeLabel = $derived(effectiveLabelMode(content, labelMode));
  let sevenths = $derived(content.kind === 'scale' && content.sevenths === true);
  let degreeChords = $derived(
    content.kind === 'scale' ? diatonicChords(content.root, content.scale, sevenths ? 4 : 3) : [],
  );
  // The selected degree's chord, under a root the Chord tab's menu offers (TICKET-038).
  let degreeSlot = $derived.by((): ChordSlot | null => {
    const picked = content.kind === 'scale' ? degreeChords[(content.degree ?? 0) - 1] : undefined;
    return picked ? { root: menuRoot(picked.root), type: picked.type } : null;
  });
  // Empty until the Chord tab has been open: its default C major was never the player's choice.
  let parkedSlots = $derived(stash.chord?.kind === 'chord' ? stash.chord.slots : []);
  let root = $derived(contentRoot(content));
  let slots = $derived(content.kind === 'chord' ? content.slots : []);
  // The one chord on show, whose scales are listed (TICKET-038).
  let fitChord = $derived(
    content.kind === 'arpeggio' ? { root: content.root, type: content.chord } : oneChord ? slot1 : null,
  );

  // The window clamps to the neck; near an edge the clicked fret stays inside it
  // but may not be dead-centre (§4).
  const clamp = (start: number) => Math.max(0, Math.min(lastFret(tuning) + 1 - win.width, start));
  const center = (fret: number) => (win.startFret = clamp(fret - Math.floor(win.width / 2)));

  // Whether ◄ ► step through a list; failing that, they move the window.
  let listed = $derived(oneChord || display.mode === 'octaves');
  let lefty = $derived(isLefty());

  /** ◄ ► steps whatever the current view is a list of: chord shapes, roots, or
   *  failing both, the window itself, which moves the way the arrow points: on a
   *  left-handed neck, ► goes to the lower frets (TICKET-040). */
  function nudge(d: number) {
    // Nothing here to step through, and the window belongs to the other tabs.
    if (tab === 'practice' || content.kind === 'identify') return;
    if (listed) {
      display.anchor = Math.max(0, Math.min(steps - 1, step + d));
    } else {
      win.startFret = clamp(win.startFret + (lefty ? -d : d));
    }
  }

  /** Any Show choice is a statement you want that view back, not the custom box. */
  const setMode = (m: Display['mode']) => (selection = null, display.mode = m);

  /** Picking a fret width is also a statement that you want the window back. */
  function setWidth(w: number) {
    win.width = w;
    win.startFret = clamp(win.startFret);
    setMode('position');
  }

  function setOctaves(n: number) {
    display.octaves = n;
    setMode('octaves');
    display.anchor = Math.min(display.anchor, usableAnchors(tuning, content, dots, n).length - 1);
  }

  /** Changing what is shown invalidates which shape or root you were on. */
  const resetStep = () => (display.anchor = 0);

  const defaultContent = (t: Kind): Content =>
    t === 'identify'
      ? { kind: 'identify', frets: defaultFrets(tuning.strings.length) }
      : structuredClone(DEFAULT_CONTENT[t]);

  /** Every change of the tuning comes through here. Identify holds one fret per string, so
   *  another string count takes it back to its default (TICKET-036), and a capo mutes the strings
   *  set above the new last fret (TICKET-041), parked or not. Another capo leaves the window
   *  on the same frets of the guitar, or moves it just clear of the capo, whatever tab is open, and starts the step over. Either one clears
   *  a dragged region, which may reach past the last fret or the last string. The instrument is
   *  told here too: Practice plays its next question straight after (TICKET-043). In the same
   *  update, not in an effect: a view that does not fit must never be drawn or saved. */
  function setTuning(next: Tuning) {
    const recount = next.strings.length !== tuning.strings.length;
    const recapo = next.capo !== tuning.capo;
    const start = fretNumber(tuning, win.startFret);
    tuning = next;
    setInstrument(instrumentFor(next));
    if (recapo) {
      win.startFret = clamp(start - fretNumber(next, 0));
      resetStep();
    }
    if (recapo || recount) {
      selection = null;
      progressionTab?.reset();
    }
    if (recount) {
      delete stash.identify;
      if (content.kind === 'identify') content = defaultContent('identify');
      return;
    }
    for (const c of [content, stash.identify]) {
      if (c?.kind === 'identify') c.frets = fitFrets(c.frets, lastFret(next));
    }
  }

  /** Each tab remembers its own content; a plain switch never carries the root
   *  across (the bridges do that, TICKET-027). Tuning and the display controls
   *  stay app-global. */
  function switchTab(next: Tab) {
    if (next === tab) return;
    stopSequence();
    tab = next;
    // To Practice, or back from it to the view that stayed active.
    if (next === 'practice' || next === content.kind) return;
    stash[content.kind] = content;
    content = stash[next] ?? defaultContent(next);
  }

  // Here, once everything a switch needs exists, and still before the first render.
  if (!link && landing.tab) switchTab(landing.tab);

  /** A bridge (TICKET-027): set a target tab's content, then switch to it. Because
   *  content is per-tab, the progression survives the excursion — the tab bar is the
   *  way back. Playback belongs to the tab it was started on, so it stops (TICKET-033).
   *  The step belongs to what was shown before, so it starts over. */
  function openContent(c: Content) {
    stopSequence();
    resetStep();
    stash[content.kind] = content;
    tab = c.kind;
    content = c;
  }

  /** Adds a chord to those the Chord tab holds, up to three, and goes there (TICKET-038). */
  function addToOverlay(slot: ChordSlot) {
    if (parkedSlots.length < 3) openContent({ kind: 'chord', slots: [...parkedSlots, slot] });
  }

  /** Selecting the same degree again clears it, back to the plain scale (§7). */
  function selectDegree(degree: number | null) {
    if (content.kind !== 'scale') return;
    content = { ...content, degree: content.degree === degree ? null : degree };
  }

  /** Triads are stored as no field at all, so a view switched there and back equals
   *  the one it started as (TICKET-038). */
  function setSevenths(on: boolean) {
    if (content.kind !== 'scale') return;
    if (on) content.sevenths = true;
    else delete content.sevenths;
  }

  /** Run back down too, the way a scale is practised. Session-only, like the layers. */
  let upDown = $state(false);
  let loop = $state(false);
  let bpm = $state(DEFAULT_BPM);

  /** Read afresh for each lap, so a change made while playing is heard from the next one (TICKET-033). */
  function lap() {
    const playable = content.kind === 'scale' || content.kind === 'arpeggio';
    const run = playable ? playedPitches(tuning, cells, notePc(root), !selection && display.mode === 'whole') : [];
    // Notes are eighths, two to a beat.
    return { midis: upDown ? [...run, ...run.slice(0, -1).reverse()] : run, gap: 30 / bpm, closes: upDown };
  }

  /** One button both starts a run and, while it sounds, stops it. */
  function play() {
    if (audioStatus.sequencing) return stopSequence();
    playSequence(lap, () => loop);
  }

  /** One per string, by string index. */
  let fretSelects = $state<HTMLSelectElement[]>([]);

  /** Sets a string's fret from the neck; picking the fret it already has mutes it (TICKET-036). */
  function pickFret(string: number, fret: number) {
    if (content.kind !== 'identify') return;
    // Asked before the dot goes away, and a keyboard user's place on the page with it.
    const byKeyboard = document.activeElement?.matches('svg :focus-visible');
    content.frets[string] = content.frets[string] === fret ? null : fret;
    if (byKeyboard) fretSelects[string].focus();
  }

  // Its own region lives inside the tab, out of reach of the state here.
  let progressionTab = $state<ReturnType<typeof Progression>>();

  const snapshot = () => {
    const base = {
      tuning: structuredClone($state.snapshot(tuning)),
      content: structuredClone($state.snapshot(content)),
    };
    // The progression and Identify tabs use none of window/labelMode/display, so their
    // favorites omit them and recompute everything else on load (§7, TICKET-036).
    return content.kind === 'progression' || content.kind === 'identify'
      ? base
      : { ...base, window: { ...win }, labelMode, display: { ...display } };
  };

  let unsaved: ReturnType<typeof snapshot>;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  // Saved at most every 300 ms. The snapshot is taken here, not in the timer, because an
  // effect only tracks what it reads synchronously (TICKET-032 §3). A change never restarts
  // the timer: a fast progression moves the step every 250 ms, and nothing would be saved.
  $effect(() => {
    unsaved = snapshot();
    saveTimer ??= setTimeout(() => {
      saveTimer = undefined;
      saveSession(unsaved);
    }, 300);
  });

  /** Replaces the active view with a favorite's or a link's. */
  function loadView(view: Snapshot) {
    // Neither a region nor a run from the old view belongs to the loaded one (TICKET-032 §2).
    stopSequence();
    selection = null;
    progressionTab?.reset();
    setTuning(structuredClone($state.snapshot(view.tuning)));
    const c = structuredClone($state.snapshot(view.content)) as Content;
    // A view loads into the tab that owns its kind, so it lands somewhere the
    // player can see rather than writing into a hidden tab (spec §7).
    stash[content.kind] = content;
    tab = c.kind;
    content = c;
    // window and labelMode are optional now — progression and Identify favorites omit them (§7).
    win = { ...(view.window ?? { startFret: 5, width: 5 }) };
    labelMode = view.labelMode ?? 'names';
    display = { ...(view.display ?? { mode: 'position', octaves: 1, anchor: 0 }) };
  }

  // The address and heading follow every change of the tab. The home page keeps its own until the
  // first one, and an address that is not ours stays. The tab of the browser goes to the name of the
  // whole app, not of each page: those titles are for search results (TICKET-046).
  let addressed: Tab = landing.tab ?? initial?.content.kind ?? 'scale';
  const reloaded = () =>
    performance.getEntriesByType('navigation').some((n) => (n as PerformanceNavigationTiming).type === 'reload');
  onMount(() => {
    if (reloaded()) document.title = HOME.title;
  });
  $effect(() => {
    if (tab === addressed) return;
    addressed = tab;
    if (!pageAt(location.pathname)) return;
    page = pageOf(tab);
    history.replaceState(null, '', page.path + location.search);
    document.title = HOME.title;
  });

  /** A link opened in a running tab (TICKET-034); an unreadable one leaves the view alone. */
  function openLink() {
    const view = takeLink();
    if (view === undefined) return;
    linkUnreadable = view === null;
    if (view) loadView(view);
  }

  const LABEL_MODES: LabelMode[] = ['names', 'degrees', 'intervals'];
  let locked = $derived(content.kind === 'chord' && content.slots.length > 1);
  let offeredModes = $derived(
    content.kind === 'scale' ? LABEL_MODES : (['names', 'intervals'] as LabelMode[]),
  );
</script>

<svelte:window
  onhashchange={openLink}
  onpointerdown={preloadAudio}
  onkeydown={(e) => {
    preloadAudio();
    if (e.target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') nudge(-1);
    if (e.key === 'ArrowRight') nudge(1);
  }}
/>

<header>
  <h1>{page.heading}</h1>
  <p>{page.tagline} <a href="/how-to-use">How to use Guitar Map</a></p>
  <!-- Always laid out: the preload fires on pointerdown, and a line appearing
       mid-click would shift the page and make that click miss its target. -->
  <p class="loading-note" style:visibility={audioStatus.loading ? 'visible' : 'hidden'}>Loading {instrumentFor(tuning)} sounds…</p>
</header>

{#if linkUnreadable}
  <div class="link-error" role="status">
    <span>This link could not be read.</span>
    <button onclick={() => (linkUnreadable = false)}>Dismiss</button>
  </div>
{/if}

<div class="tabs" role="tablist" aria-label="View">
  {#each TABS as t}
    <button role="tab" aria-selected={tab === t} onclick={() => switchTab(t)}>{t}</button>
  {/each}
</div>

{#snippet playRow(what: string)}
  <div class="row">
    <button class="grow" onclick={play}>{audioStatus.sequencing ? '■ Stop' : `▶ Play ${what}`}</button>
    <button class="x" aria-pressed={upDown} onclick={() => (upDown = !upDown)} aria-label="Up and back down" title="Up and back down">↑↓</button>
    <button class="x" aria-pressed={loop} onclick={() => (loop = !loop)} aria-label="Loop" title="Loop">⟳</button>
  </div>
  <!-- Rewritten by hand: 300 typed at 240 changes no state. -->
  <div class="row tempo">
    <label for="bpm">BPM</label>
    <input
      id="bpm"
      type="number"
      min={MIN_BPM}
      max={MAX_BPM}
      value={bpm}
      onchange={(e) => {
        bpm = commitBpm(e.currentTarget.value, bpm);
        e.currentTarget.value = String(bpm);
      }}
    />
  </div>
{/snippet}

{#snippet triadLegend()}
  <li><i style="background:var(--c-root)"></i>root</li>
  <li><i style="background:var(--c-triad)"></i>3rd</li>
  <li><i style="background:var(--c-fifth)"></i>5th</li>
{/snippet}

<main>
  {#if tab === 'practice'}
    <Practice bind:tuning={() => tuning, setTuning} />
  {:else if content.kind === 'progression'}
    <Progression bind:this={progressionTab} bind:content bind:tuning={() => tuning, setTuning} {snapshot} onLoad={loadView} onBridge={openContent} />
  {:else if content.kind === 'identify'}
  <aside>
    <h3>Frets</h3>
    <!-- The keyboard and touch route. The highest string first, as on the neck. -->
    <div class="frets">
      {#each content.frets as _, i}
        {@const s = content.frets.length - 1 - i}
        <label for="fret-{s}">String {i + 1} fret</label>
        <select id="fret-{s}" bind:this={fretSelects[s]} bind:value={content.frets[s]}>
          <option value={null}>×</option>
          {#each { length: lastFret(tuning) + 1 } as _, f}<option value={f}>{fretNumber(tuning, f)}</option>{/each}
        </select>
      {/each}
    </div>
    <div class="row">
      <button class="grow" disabled={!cells.size} onclick={() => strum(cellMidis(tuning, cells))}>▶ Play</button>
      <button class="grow" onclick={() => (content = { kind: 'identify', frets: tuning.strings.map(() => null) })}>Clear</button>
    </div>

    <TuningPicker bind:tuning={() => tuning, setTuning} />
    <Favorites {snapshot} onLoad={loadView} />
  </aside>

  <section>
    <h2>{describeContent(content, tuning.capo)}</h2>
    <Fretboard
      {tuning} {dots} {win} {cells} {ghosts} {muted} {lefty}
      exportTitle={`${describeView(content, tuning)} — ${tuningTitle(tuning)}`}
      exportName={fileSlug(favoriteName(snapshot()))}
      barre={null}
      showWindow={false}
      onCenter={center}
      onPlayNote={playNote}
      onPickRoot={() => {}}
      onPickCell={pickFret}
      follow={false /* the neck must not move from under the pointer */}
    />
    <!-- Under the neck, so that a longer list never moves it from under the pointer. -->
    <ChordNames {tuning} frets={content.frets} onOpen={openContent} />
    <p class="hint">Click a position to set its string's fret. Click a note to mute its string.</p>
    <ul class="legend">
      {#if identifyFrets(tuning, content.frets).length}
        {@render triadLegend()}
        <li><i style="background:var(--c-seventh)"></i>7th</li>
        <li><i style="background:var(--c-ext)"></i>other chord tone</li>
      {/if}
      <li><i class="open"></i>open string</li>
    </ul>
  </section>
  {:else}
  <aside>
    {#if content.kind === 'scale'}
      <div class="row">
        <select class="root" bind:value={content.root} aria-label="Root note" onchange={resetStep}>
          {#each ROOTS as r}<option value={r}>{r}</option>{/each}
        </select>
        <select bind:value={content.scale} aria-label="Scale" onchange={() => (selectDegree(null), resetStep())}>
          {#each SCALE_GROUPS as { label, types }}
            <optgroup {label}>
              {#each types as s}<option value={s}>{s}</option>{/each}
            </optgroup>
          {/each}
        </select>
      </div>
      {@render playRow('scale')}

      <!-- Seven-note scales only; for the others the selector is hidden, not disabled (§7). -->
      {#if degreeChords.length}
        <h3>Diatonic {sevenths ? '7ths' : 'triads'}</h3>
        <div class="seg" role="group" aria-label="Diatonic chord size">
          <button aria-pressed={!sevenths} onclick={() => setSevenths(false)}>Triads</button>
          <button aria-pressed={sevenths} onclick={() => setSevenths(true)}>7ths</button>
        </div>
        <div class="chips">
          {#each degreeChords as t}
            <button
              aria-pressed={content.degree === t.degree}
              onclick={() => selectDegree(t.degree)}
            >
              <b>{t.numeral}</b><span>{t.symbol}</span>
            </button>
          {/each}
        </div>
        {#if degreeSlot}
          {@const slot = degreeSlot}
          <div class="row">
            <button class="grow" onclick={() => openContent({ kind: 'chord', slots: [slot] })}>Open in Chord tab</button>
            <button class="grow" disabled={parkedSlots.length >= 3} onclick={() => addToOverlay(slot)}>Add to overlay</button>
          </div>
          {#if parkedSlots.length >= 3}
            <p class="muted">The Chord tab already has three chords, the most an overlay can hold.</p>
          {/if}
          <button class="wide" onclick={() => selectDegree(null)}>Clear {sevenths ? '7th' : 'triad'}</button>
        {/if}
      {/if}
    {:else if content.kind === 'arpeggio'}
      <div class="row">
        <select class="root" bind:value={content.root} aria-label="Root note" onchange={resetStep}>
          {#each ROOTS as r}<option value={r}>{r}</option>{/each}
        </select>
        <select bind:value={content.chord} aria-label="Chord type" onchange={resetStep}>
          {#each CHORD_GROUPS as { label, types }}
            <optgroup {label}>
              {#each types as c}<option value={c}>{c}</option>{/each}
            </optgroup>
          {/each}
        </select>
      </div>
      {@render playRow('arpeggio')}
    {:else}
      {#each slots as slot, i}
        <div class="row">
          {#if slots.length > 1}
            <span class="swatch" style="background:{CHORD_COLORS[i]}" aria-hidden="true">{i + 1}</span>
          {/if}
          <select class="root" bind:value={slot.root} aria-label="Chord {i + 1} root" onchange={resetStep}>
            {#each ROOTS as r}<option value={r}>{r}</option>{/each}
          </select>
          <select bind:value={slot.type} aria-label="Chord {i + 1} type" onchange={resetStep}>
            {#each CHORD_GROUPS as { label, types }}
              <optgroup {label}>
                {#each types as c}<option value={c}>{c}</option>{/each}
              </optgroup>
            {/each}
          </select>
          <button
            class="x" aria-label="Play {chordSymbol(slot.root, slot.type, oneChord ? slot.bass : undefined)}"
            onclick={() => strum(chordVoicing(tuning, cells, slot.root, slot.type, oneChord ? slot.bass : undefined))}>▶</button
          >
          {#if slots.length > 1}
            <button
              class="x" aria-label="Remove chord {i + 1}"
              onclick={() => (content = { kind: 'chord', slots: slots.filter((_, k) => k !== i) })}>×</button
            >
          {/if}
        </div>

        <!-- Only for a lone chord: the overlay draws pitch classes, not shapes,
             so there is no bottom for a bass to be. A bass set here survives
             adding a second chord and comes back when you remove it. -->
        {#if slots.length === 1}
          <label class="check">
            <input
              type="checkbox"
              checked={slot.bass !== undefined}
              onchange={(e) => (
                (slot.bass = e.currentTarget.checked ? defaultBass(slot.type) : undefined), resetStep()
              )}
            />
            Slash chord — bass note
          </label>
          {#if slot.bass !== undefined}
            <select class="wide" bind:value={slot.bass} aria-label="Bass note" onchange={resetStep}>
              {#each bassOptions(slot.root, slot.type) as b, semi}
                <option value={semi}>{b.name} — {b.interval}</option>
              {/each}
            </select>
          {/if}
        {/if}
      {/each}
      {#if slots.length < 3}
        <button class="wide" onclick={() => (content = { kind: 'chord', slots: [...slots, { root, type: 'major' }] })}>
          + Add chord
        </button>
      {/if}
    {/if}

    {#if fitChord}
      <!-- Keyed, so another chord closes "Show all" again. -->
      {#key `${fitChord.root} ${fitChord.type}`}
        <ScalesThatFit root={fitChord.root} type={fitChord.type} onOpen={openContent} />
      {/key}
    {/if}

    <h3>Show</h3>
    <!-- A chord is a shape to hold, so it offers shapes; a scale or arpeggio is
         a pattern to run, so it offers a position or a span of octaves. -->
    <!-- A live selection is its own mode, so it wins the pressed state until you
         either clear it or pick another view (which clears it). -->
    <div class="seg" role="group" aria-label="How much of the neck to show">
      {#if oneChord}
        <button aria-pressed={!selection && display.mode !== 'whole'} onclick={() => setMode('position')}>
          Voicings
        </button>
      {:else}
        <button aria-pressed={!selection && display.mode === 'position'} onclick={() => setMode('position')}>
          Position
        </button>
        <button aria-pressed={!selection && display.mode === 'octaves'} onclick={() => setMode('octaves')}>
          Octaves
        </button>
      {/if}
      <button aria-pressed={!selection && display.mode === 'whole'} onclick={() => setMode('whole')}>
        Whole neck
      </button>
    </div>
    {#if selection}
      <div class="seg" role="group" aria-label="Custom selection">
        <button aria-pressed={true} onclick={() => (selection = null)}>Custom selection — clear</button>
      </div>
    {/if}

    {#if !selection && display.mode !== 'whole' && !oneChord}
      {#if display.mode === 'position'}
        <div class="seg" role="group" aria-label="Window width">
          {#each [4, 5, 6] as w}
            <button aria-pressed={win.width === w} onclick={() => setWidth(w)}>{w} frets</button>
          {/each}
        </div>
      {:else}
        <div class="seg" role="group" aria-label="How many octaves">
          {#each [1, 2, 3] as n}
            <button aria-pressed={display.octaves === n} onclick={() => setOctaves(n)}>{n} oct</button>
          {/each}
        </div>
      {/if}
    {/if}

    {#if !selection && display.mode !== 'whole' && !noShapes}
      <div class="row">
        <button class="x" aria-label={listed ? 'Previous' : lefty ? 'higher frets' : 'lower frets'} onclick={() => nudge(-1)}>◄</button>
        <span class="readout">
          {#if oneChord}
            {voicingReadout(voicingShape, tuning.capo)}
          {:else if display.mode === 'octaves'}
            {rootLabel} → {topLabel} · str {tuning.strings.length - anchor.string}, fr {anchor.fret}
          {:else}
            frets {fretNumber(tuning, win.startFret)}–{fretNumber(tuning, win.startFret + win.width - 1)}
          {/if}
        </span>
        <button class="x" aria-label={listed ? 'Next' : lefty ? 'lower frets' : 'higher frets'} onclick={() => nudge(1)}>►</button>
      </div>
      {#if oneChord}
        <p class="muted">Shape {step + 1} of {steps}, low to high.</p>
      {:else if display.mode === 'octaves'}
        <p class="muted">Root {step + 1} of {steps}, across every string.</p>
      {/if}
    {/if}

    <h3>Labels</h3>
    <!-- In overlay the toggle greys out rather than disappearing, and returns at
         one chord (§9). Degrees need a tonic, so chord/arpeggio omit them (§3). -->
    <div class="seg" role="group" aria-label="Note labels">
      {#each offeredModes as m}
        <button aria-pressed={activeLabel === m} disabled={locked} onclick={() => (labelMode = m)}>{m}</button>
      {/each}
    </div>
    {#if locked}
      <p class="muted">Locked to note names while more than one chord is shown.</p>
    {/if}

    <TuningPicker bind:tuning={() => tuning, setTuning} />
    <Favorites {snapshot} onLoad={loadView} />
  </aside>

  <section>
    <h2>{describeContent(content)}{describeShape(content, tuning.capo)}</h2>
    <Fretboard
      {tuning} {dots} {win} {cells} {ghosts} {muted} {lefty}
      bind:selection
      exportTitle={`${describeContent(content)} — ${tuningTitle(tuning)}`}
      exportName={fileSlug(favoriteName(snapshot()))}
      barre={neck.barre}
      showWindow={!selection && display.mode === 'position' && !oneChord}
      onCenter={center}
      onPlayNote={playNote}
      onPickRoot={(anchor) => (display.anchor = anchor)}
    />
    <p class="hint">
      {#if selection}
        Only the notes inside your selection. Drag again to move it, or clear it to go back.
      {:else if display.mode === 'whole'}
        Every occurrence across the neck, all read equally. Click a fret to centre a position.
      {:else if display.mode === 'octaves'}
        {display.octaves} octave{display.octaves > 1 ? 's' : ''} up from {rootLabel}. Dashed roots
        are the other places this shape starts — click one to move there. ← → steps too.
      {:else if noShapes}
        No playable {describeContent(content)} in this tuning — try a different bass.
      {:else if oneChord}
        A shape you can hold: root included{slot1?.bass !== undefined
          ? `, ${bassOptions(slot1.root, slot1.type)[slot1.bass].name} in the bass (badged B)`
          : ''}{neck.barre
          ? `, barred at fret ${fretNumber(tuning, neck.barre.fret)}`
          : ''}. ← → step through the {steps} shapes up the neck.
      {:else}
        Notes in the position. Click a fret to move it; ← → nudge it. Click any note to hear it.
      {/if}
      {#if neck.omits.length}
        <span class="omit">This shape omits {neck.omits.join(', ')}.</span>
      {/if}
    </p>
    <ul class="legend">
      {#if slots.length > 1}
        {#each slots as slot, i}
          <li><i style="background:{CHORD_COLORS[i]}"></i>{i + 1} — {chordSymbol(slot.root, slot.type)}</li>
        {/each}
        <li><i class="split"></i>split fill = shared note</li>
      {:else}
        {@render triadLegend()}
        <!-- A selected degree fades the rest of the scale back, so the extensions
             only exist as colours when none is selected, and 7th only without a triad. -->
        {#if !(content.kind === 'scale' && content.degree) || sevenths}
          <li><i style="background:var(--c-seventh)"></i>7th</li>
        {/if}
        {#if content.kind === 'scale' && content.degree}
          <li><i style="background:var(--c-scale)"></i>scale tone</li>
        {:else}
          <li><i style="background:var(--c-ext)"></i>other {content.kind === 'scale' ? 'scale' : 'chord'} tone</li>
        {/if}
      {/if}
      <li><i class="open"></i>open string</li>
    </ul>
  </section>
  {/if}
</main>

<footer>
  <span>© {new Date().getFullYear()} DevAurora</span>
  <a class="button" href="mailto:hello@devaurora.io">Contact us!</a>
  <a class="button" href="/privacy">Privacy</a>
</footer>

<style>
  /* The neck grows into the space up to 1920; past that the whole page centres
     rather than stretching. width:100% is needed alongside auto margins here:
     #app is a flex column (footer, §sticky-footer), and a flex item with auto
     cross-axis margins shrinks to content instead of stretching unless it has
     an explicit width. */
  .link-error, .tabs, main { width: 100%; max-width: 1920px; margin: 0 auto; }

  .link-error { display: flex; align-items: center; gap: 10px; padding: 8px 24px 0; color: var(--warn); font-size: 0.84rem; }

  .tabs { display: flex; flex-wrap: wrap; gap: 4px; padding: 8px 24px 0; }
  .tabs button { text-transform: capitalize; padding: 7px 16px; }
  .tabs button[aria-selected='true'] {
    background: var(--accent); border-color: var(--accent); color: var(--accent-ink); font-weight: 700;
  }
  main { display: grid; grid-template-columns: 380px minmax(0, 1fr); gap: 20px; padding: 16px 24px 60px; align-items: start; flex: 1; }
  /* Narrow screens stack: the neck first, the controls under it. */
  @media (max-width: 900px) { main { grid-template-columns: 1fr; } section { order: -1; } }

  aside { background: var(--panel); border: 1px solid var(--hair); border-radius: 12px; padding: 14px; }
  section { min-width: 0; }
  section h2 { font-size: 1rem; margin: 0 0 10px; font-family: var(--font-mono); }

  .seg { display: flex; gap: 4px; margin-top: 6px; }
  .seg button { flex: 1; text-transform: capitalize; }
  .wide { width: 100%; margin-top: 6px; }
  .grow { flex: 1; }
  .tempo { font-size: 0.82rem; }
  .tempo input { width: 5em; }
  .check { display: flex; align-items: center; gap: 7px; margin-top: 8px; font-size: 0.82rem; }
  .frets { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; align-items: center; margin-top: 6px; font-size: 0.82rem; }
  .readout { flex: 1; text-align: center; font-family: var(--font-mono); font-size: 0.78rem; color: var(--muted); }

  .chips { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-top: 6px; }
  .chips button { display: flex; flex-direction: column; gap: 1px; padding: 4px 2px; line-height: 1.1; }
  .chips b { font-family: var(--font-mono); font-size: 0.8rem; }
  .chips span { font-size: 0.66rem; color: var(--muted); }
  .chips button[aria-pressed='true'] span { color: inherit; }

  .swatch {
    width: 20px; height: 20px; border-radius: 50%; flex: none; color: #fff;
    font-size: 0.7rem; font-weight: 700; display: grid; place-items: center;
  }
  .hint { color: var(--muted); font-size: 0.78rem; margin: 8px 0 0; }
  .omit { color: var(--warn); }

  .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; list-style: none; padding: 0; margin: 10px 0 0; font-size: 0.78rem; color: var(--muted); }
  .legend li { display: inline-flex; align-items: center; gap: 6px; }
  .legend i { width: 13px; height: 13px; border-radius: 50%; flex: none; }
  .legend i.split { background: linear-gradient(90deg, var(--c-ch1) 50%, var(--c-ch2) 50%); }
  .legend i.open { background: var(--panel); border: 2.5px solid var(--muted); }

  footer {
    display: flex; justify-content: center; align-items: center; gap: 16px;
    padding: 16px 24px; border-top: 1px solid var(--hair); color: var(--muted); font-size: 0.8rem;
  }
  footer .button { color: var(--muted); text-decoration: none; }
  footer .button:hover { text-decoration: underline; }

  @media print {
    .link-error, .tabs, aside, .hint, footer { display: none; }
    main { display: block; padding: 0; }
  }
</style>
