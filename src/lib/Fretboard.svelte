<script lang="ts">
  /**
   * Whole-neck horizontal fretboard with the position window highlighted in place
   * (spec §3, §4). String count comes from the tuning — never hard-coded (§5).
   *
   * Dumb by design: it draws whatever pitch classes `dots` hands it.
   */
  import { downloadBlob, pngBlob, standaloneSvg, svgBlob } from './export';
  import { FRET_W, fretAt, fretX, neckWidth } from './neck';
  import { LAST_FRET, fretMidi, fretNumber, lastFret, pitchFromMidi, type FretWindow, type Tuning } from './theory';
  import { cellKey, type Barre, type Dot, type NeckSelection } from './view';

  let {
    tuning,
    dots,
    cells,
    barre,
    ghosts,
    showWindow,
    win,
    lines = [],
    muted = [],
    lefty = false,
    follow = true,
    selection = $bindable(null),
    exportTitle = '',
    exportName = 'guitar-map',
    onCenter,
    onPlayNote,
    onPickRoot,
    onPickCell,
  }: {
    tuning: Tuning;
    dots: Map<number, Dot>;
    /** Which `(string, fret)` positions get a dot — see `board`. */
    cells: ReadonlySet<string>;
    /** Set when the shape can be held with one finger across a run of strings. */
    barre: Barre | null;
    /** Other roots this shape could start from, as cell → anchor index. */
    ghosts: ReadonlyMap<string, number>;
    /** The window is only meaningful in position mode; elsewhere nothing is emphasised. */
    showWindow: boolean;
    win: FretWindow;
    /** Guide-tone lines as cell-key pairs, drawn as arrowed `--accent` strokes (§6). */
    lines?: { from: string; to: string }[];
    /** Strings drawn with a × at the nut — not played (0 = lowest). */
    muted?: number[];
    /** Mirrors the neck for a left-handed player: the nut on the right (TICKET-040). */
    lefty?: boolean;
    /** Scrolls a neck wider than its column to the shape whenever that changes. */
    follow?: boolean;
    /** Dragged-out region of neck. The parent owns it — it filters `cells` — but
     *  the gesture and the Clear control live here, where the neck is. */
    selection?: NeckSelection | null;
    /** Drawn above the neck in an exported image (TICKET-035). */
    exportTitle?: string;
    /** File name of an exported image, without the extension. */
    exportName?: string;
    onCenter: (fret: number) => void;
    onPlayNote: (midi: number) => void;
    /** Re-anchor the octave view on one of the faint roots. */
    onPickRoot: (anchor: number) => void;
    /** When set, a click anywhere on the neck reports its cell and does nothing else, and
     *  so do Enter and Space on a dot; dragging is off (TICKET-036). 0 = lowest string. */
    onPickCell?: (string: number, fret: number) => void;
  } = $props();

  const STRING_H = 34;
  const PAD_T = 22;
  /** Physical frets, counted from the nut and not from a capo. */
  const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
  const DOUBLE_INLAYS = [12, 24];

  let count = $derived(tuning.strings.length);
  let capo = $derived(tuning.capo ?? 0);
  let last = $derived(lastFret(tuning));
  let width = $derived(neckWidth(last));
  /** With a capo the neck is shorter, not stretched: a fret stays as wide as without one (TICKET-041). */
  let scale = $derived(capo ? `--neck-scale: ${width / neckWidth(LAST_FRET)}` : undefined);
  /** Inlays stay at their physical frets; those on or behind the capo are not drawn (TICKET-041). */
  let fromCapo = $derived((frets: number[]) => frets.map((f) => f - capo).filter((f) => f > 0));
  let height = $derived(PAD_T + count * STRING_H + 26);

  let x = $derived((fret: number) => fretX(fret, last, lefty));
  /** The left edge of a run of cells, which is at its highest fret when mirrored. */
  let leftEdge = $derived((from: number, to: number) => Math.min(x(from), x(to)) - FRET_W / 2);
  /** Which way along x the frets run from the nut. */
  let dir = $derived(lefty ? -1 : 1);
  // String 0 is the lowest pitch and sits at the bottom, as on a chart.
  let y = $derived((s: number) => PAD_T + (count - 1 - s) * STRING_H + STRING_H / 2);

  /** Pie wedge, so a shared overlay note splits its fill between contributing chords. */
  function wedge(cx: number, cy: number, r: number, i: number, n: number) {
    if (n === 1) return '';
    const a = (k: number) => (-Math.PI / 2) + (2 * Math.PI * k) / n;
    const [x0, y0] = [cx + r * Math.cos(a(i)), cy + r * Math.sin(a(i))];
    const [x1, y1] = [cx + r * Math.cos(a(i + 1)), cy + r * Math.sin(a(i + 1))];
    return `M${cx},${cy} L${x0},${y0} A${r},${r} 0 ${2 / n > 1 ? 1 : 0} 1 ${x1},${y1} Z`;
  }

  const inWindow = (f: number) => f >= win.startFret && f < win.startFret + win.width;
  const barred = (s: number, f: number) =>
    !!barre && barre.fret === f && s >= barre.from && s <= barre.to;

  let scroller: HTMLDivElement;

  // A neck wider than its column starts at the nut, on either side (TICKET-040),
  // and again when a capo changes its length.
  $effect(() => {
    void width;
    scroller.scrollLeft = lefty ? scroller.scrollWidth : 0;
  });

  /** The positions of the shape as text, so that only another shape scrolls the neck, not a new but equal set. */
  let shape = $derived(follow ? [...cells].join(' ') : '');

  // Then the neck scrolls just far enough to show the shape, and again when the shape changes.
  $effect(() => {
    if (!shape) return;
    const frets = shape.split(' ').map((cell) => Number(cell.split(':')[1]));
    const [lo, hi] = [Math.min(...frets), Math.max(...frets)];
    const px = scroller.scrollWidth / width;
    let from = leftEdge(lo, hi) * px;
    let to = from + (hi - lo + 1) * FRET_W * px;
    // Fret 0 brings the names of the strings along, at the nut end of the drawing.
    if (lo === 0 && lefty) to = scroller.scrollWidth;
    else if (lo === 0) from = 0;
    const view = scroller.clientWidth;
    const now = scroller.scrollLeft;
    // Too long to fit, and it fills at least half of the view: the player is looking at it already.
    if (to - from > view && Math.min(to, now + view) - Math.max(from, now) >= view / 2) return;
    const [least, most] = [from, to - view].sort((a, b) => a - b);
    scroller.scrollLeft = Math.max(least, Math.min(most, now));
  });

  // ---- drag to isolate a region of neck -----------------------------------------

  let svg: SVGSVGElement;
  let drag = $state<{ s0: number; f0: number; s1: number; f1: number } | null>(null);
  // Not $state: only read back inside the click that follows the drag.
  let dragged = false;

  const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, v));

  /** Which cell a pointer is over. The viewBox scales with the column, so client
   *  pixels are converted through the rendered size rather than assumed 1:1. */
  function cellAt(e: MouseEvent) {
    const r = svg.getBoundingClientRect();
    const ux = ((e.clientX - r.left) * width) / r.width;
    const uy = ((e.clientY - r.top) * height) / r.height;
    return {
      s: clamp(count - 1 - Math.round((uy - PAD_T - STRING_H / 2) / STRING_H), count - 1),
      f: fretAt(ux, last, lefty),
    };
  }

  let marquee = $derived.by(() => {
    // A drag on a pickable neck is still followed, so that the click ending it picks nothing.
    if (drag && !onPickCell) {
      return {
        fromString: Math.min(drag.s0, drag.s1), toString: Math.max(drag.s0, drag.s1),
        fromFret: Math.min(drag.f0, drag.f1), toFret: Math.max(drag.f0, drag.f1),
      };
    }
    return selection;
  });

  function down(e: PointerEvent) {
    // ponytail: mouse and pen only — claiming touch here would take the neck's
    // horizontal scroll away. Add a `touch-action` dance if tablets ask for it.
    if (e.pointerType === 'touch') return;
    const { s, f } = cellAt(e);
    drag = { s0: s, f0: f, s1: s, f1: f };
    dragged = false;
  }

  function moved(e: PointerEvent) {
    if (!drag) return;
    // Released off the neck before it became a drag: nothing captured the up.
    if (!e.buttons) return up();
    const { s, f } = cellAt(e);
    // Capture only once it is a drag: captured, the up and click retarget to the
    // <svg>, and a plain click would never reach the dot or fret it landed on.
    if (!dragged && (s !== drag.s0 || f !== drag.f0)) {
      dragged = true;
      svg.setPointerCapture(e.pointerId);
    }
    drag = { ...drag, s1: s, f1: f };
  }

  /** A drag that never left its starting cell is a click, and is left alone. */
  function up() {
    if (dragged && marquee) selection = marquee;
    drag = null;
  }

  function pick(e: MouseEvent) {
    if (!onPickCell) return;
    const { s, f } = cellAt(e);
    onPickCell(s, f);
  }

  // ---- export (TICKET-035) --------------------------------------------------------

  let exportFailed = $state(false);

  async function save(kind: 'svg' | 'png') {
    exportFailed = false;
    // Read before the wait below, during which the view can change.
    const filename = `${exportName}.${kind}`;
    try {
      const image = standaloneSvg(svg, exportTitle);
      downloadBlob(kind === 'svg' ? svgBlob(image) : await pngBlob(image), filename);
    } catch {
      exportFailed = true;
    }
  }
</script>

<!-- Escape is the gesture people already try; the button is the one a keyboard
     user can reach. Making a selection is mouse-only — the neck is fully usable
     without one, so nothing is lost, only unavailable. -->
<svelte:window onkeydown={(e) => e.key === 'Escape' && (selection = null)} />

<div class="selbar">
  {#if selection}
    <span>
      <!-- Guitarists count from the high string down, so the higher index is the lower number. -->
      Showing strings {count - selection.toString}–{count - selection.fromString}, frets
      {fretNumber(tuning, selection.fromFret)}–{fretNumber(tuning, selection.toFret)}.
    </span>
    <button onclick={() => (selection = null)}>Clear selection</button>
  {:else if !onPickCell}
    <span>Drag across the neck to show only that part of it.</span>
  {/if}
  <div class="export" role="group" aria-label="Download or print the neck">
    <button onclick={() => save('svg')} title="Download the neck as an SVG image">SVG</button>
    <button onclick={() => save('png')} title="Download the neck as a PNG image">PNG</button>
    <button onclick={() => window.print()} title="Print the neck">Print</button>
  </div>
</div>
{#if exportFailed}
  <p class="warn" role="status">The image could not be saved.</p>
{/if}

<div class="scroll" bind:this={scroller}>
  <!-- The click is the pointer route only: the dots take keys, and `onPickCell` comes with controls beside the neck. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <svg
    bind:this={svg}
    viewBox="0 0 {width} {height}" role="group" aria-label="Fretboard" style={scale}
    onpointerdown={down} onpointermove={moved} onpointerup={up} onpointercancel={up}
    onclickcapture={(e) => { if (dragged) { e.stopPropagation(); dragged = false; } }}
    onclick={pick}
  >
    <defs>
      <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="var(--wood-2)" />
        <stop offset="1" stop-color="var(--wood-1)" />
      </linearGradient>
      <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
      </marker>
    </defs>

    <rect
      x={leftEdge(0, last)} y={PAD_T - 8}
      width={(last + 1) * FRET_W} height={count * STRING_H + 16}
      rx="6" fill="url(#wood)"
    />

    <!-- The position window is emphasis on the whole neck, not a separate view (§4).
         Outside position mode every drawn note is equally in play, so there is
         nothing to emphasise and the band would only mislead. -->
    {#if showWindow}
      <rect
        x={leftEdge(win.startFret, win.startFret + win.width - 1)} y={PAD_T - 8}
        width={win.width * FRET_W} height={count * STRING_H + 16}
        fill="var(--accent)" opacity=".14" stroke="var(--accent)" stroke-width="2" rx="4"
      />
    {/if}

    {#each fromCapo(INLAYS) as f}
      <circle cx={x(f)} cy={PAD_T + (count * STRING_H) / 2} r="5" fill="var(--inlay)" opacity=".4" />
    {/each}
    {#each fromCapo(DOUBLE_INLAYS) as f}
      <circle cx={x(f)} cy={PAD_T + count * STRING_H * 0.3} r="5" fill="var(--inlay)" opacity=".4" />
      <circle cx={x(f)} cy={PAD_T + count * STRING_H * 0.7} r="5" fill="var(--inlay)" opacity=".4" />
    {/each}

    {#each { length: last } as _, i}
      {@const wire = x(i + 1) - (dir * FRET_W) / 2}
      <line
        x1={wire} y1={PAD_T - 4} x2={wire} y2={PAD_T + count * STRING_H + 4}
        stroke="var(--wire)" stroke-width={i === 0 ? 4 : 2}
      />
    {/each}

    {#each tuning.strings as pitch, s}
      <line
        x1={x(0) - dir * FRET_W * 0.42} y1={y(s)} x2={x(last) + dir * 12} y2={y(s)}
        stroke="var(--string)" stroke-width={1 + (count - 1 - s) * 0.3}
      />
      <text x={x(0) - dir * FRET_W * 0.55} y={y(s) + 4} class="edge" text-anchor={lefty ? 'start' : 'end'}>{capo ? pitchFromMidi(fretMidi(tuning, s, 0)).note : pitch.note}</text>
    {/each}

    <!-- Under the click zones and the dots, so that open notes stay readable and clickable (TICKET-041). -->
    {#if capo}
      <rect
        x={x(0) - 8} y={PAD_T - 6} width="16" height={count * STRING_H + 12}
        rx="8" fill="#26221c" stroke="var(--wire)" stroke-width="2"
      />
      <text x={x(0)} y="10" class="capo" text-anchor="middle">Capo {capo}</text>
    {/if}

    <!-- Click any fret to centre the window on it (§4). Deliberately not a tab
         stop: 25 of these would bury the note dots, and ← → already move the
         window from the keyboard. -->
    {#each { length: last + 1 } as _, f}
      <g role="presentation" onclick={() => { if (!onPickCell) onCenter(f); }}>
        <rect
          x={x(f) - FRET_W / 2} y={PAD_T - 8} width={FRET_W} height={count * STRING_H + 16}
          fill="transparent" class="fretzone"
        />
        <text x={x(f)} y={height - 8} class="fretnum" class:on={showWindow && inWindow(f)} text-anchor="middle">{fretNumber(tuning, f)}</text>
      </g>
    {/each}

    {#if barre}
      <rect
        x={x(barre.fret) - 13} y={y(barre.to) - 13}
        width="26" height={y(barre.from) - y(barre.to) + 26}
        rx="13" fill="var(--inlay)" opacity=".3"
      />
    {/if}

    {#each tuning.strings as _, s}
      {#each { length: last + 1 } as _, f}
        {@const midi = fretMidi(tuning, s, f)}
        {@const key = cellKey(s, f)}
        {@const played = cells.has(key)}
        {@const ghost = !played && ghosts.has(key)}
        {@const dot = played || ghost ? dots.get(midi % 12) : undefined}
        {#if dot}
          <!-- §4.5's next-chord ghost draws dashed like the octave-view ghost, but
               in --accent; both share the outlined, panel-filled, ink-labelled look. -->
          {@const outline = played && !!dot.outline}
          {@const dashed = ghost || outline}
          <!-- Open strings read as the ring every chart draws them as, so a note
               sounded by the nut is never mistaken for one you have to fret. -->
          {@const open = played && f === 0 && !outline}
          {@const r = dashed ? 11 : dot.faded ? 10 : 13}
          {@const activate = () =>
            onPickCell ? onPickCell(s, f) : ghost ? onPickRoot(ghosts.get(key)!) : onPlayNote(midi)}
          <g
            role="button" tabindex="0"
            class="dot" class:faded={dot.faded && played && !outline} class:ghost class:outline
            aria-label={ghost
              ? `Start the shape from ${dot.name}, string ${count - s} fret ${fretNumber(tuning, f)}`
              : `${dot.name}, ${dot.role}, ${open ? `open string ${count - s}` : `string ${count - s} fret ${fretNumber(tuning, f)}`}${outline ? ', next chord' : ''}${dot.cutRing ? ', held into the next chord' : ''}${barred(s, f) ? ', barred' : ''}`}
            onclick={(e) => {
              // Not left to `pick`: a screen reader's click may come without a position.
              if (onPickCell) e.stopPropagation();
              activate();
            }}
            onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), activate())}
          >
            {#if dashed}
              <circle
                cx={x(f)} cy={y(s)} r={r} fill="var(--panel)"
                stroke={outline ? 'var(--accent)' : dot.colors[0]} stroke-width="2" stroke-dasharray="3 2.5"
              />
            {:else}
              <circle
                cx={x(f)} cy={y(s)} r={r}
                fill={open ? 'var(--panel)' : dot.colors[0]}
                stroke={open ? dot.colors[0] : 'none'} stroke-width="3.5"
              />
              <!-- An open note in overlay keeps its numeric badge, which carries
                   chord identity on its own, rather than filling the ring in. -->
              {#if dot.colors.length > 1 && !open}
                {#each dot.colors as color, i}
                  <path d={wedge(x(f), y(s), r, i, dot.colors.length)} fill={color} />
                {/each}
              {/if}
              {#if !open}
                <circle cx={x(f)} cy={y(s)} r={r + 2.5} fill="none" stroke={dot.colors[0]} stroke-width="1.6" opacity=".5" />
              {/if}
              <!-- §3's exception note: a chord tone outside the parent scale, ringed in --warn. -->
              {#if dot.warnRing}
                <circle cx={x(f)} cy={y(s)} r={r + 3.5} fill="none" stroke="var(--warn)" stroke-width="2" />
              {/if}
              <!-- §6's held common tone: a ring of panel colour cut into the dot — shape, not hue. -->
              {#if dot.cutRing}
                <circle cx={x(f)} cy={y(s)} r={r * 0.52} fill="none" stroke="var(--panel)" stroke-width="3" />
              {/if}
            {/if}
            <!-- Every dot always carries its text label, so nothing is encoded by colour alone (§1). -->
            <text x={x(f)} y={y(s) + 3.5} text-anchor="middle" class="lbl" class:ink={dashed || open}>{dot.label}</text>
            {#if dot.badge && !dashed}
              <!-- A pill, not a circle: overlay badges like "1·2·3" outgrow a fixed round. -->
              {@const bw = Math.max(14, dot.badge.length * 5 + 6)}
              <rect x={x(f) + r - bw / 2} y={y(s) - r - 7} width={bw} height="14" rx="7" fill="var(--panel)" stroke={dot.colors[0]} stroke-width="1.2" />
              <text x={x(f) + r} y={y(s) - r + 3} text-anchor="middle" class="badge">{dot.badge}</text>
            {/if}
          </g>
        {/if}
      {/each}
    {/each}

    {#each muted as s}
      <text x={x(0)} y={y(s) + 6} text-anchor="middle" class="mute" aria-hidden="true">×</text>
    {/each}

    <!-- Outline only, drawn over everything: the region it frames is the only one
         with notes in it, so there is nothing outside to dim. -->
    {#if marquee}
      <rect
        x={leftEdge(marquee.fromFret, marquee.toFret)} y={y(marquee.toString) - STRING_H / 2}
        width={(marquee.toFret - marquee.fromFret + 1) * FRET_W}
        height={(marquee.toString - marquee.fromString + 1) * STRING_H}
        class="marquee" rx="4"
      />
    {/if}

    <!-- Guide-tone lines: the only stroke on this tab (§6). Drawn last, over the dots. -->
    {#each lines as ln}
      {@const a = ln.from.split(':').map(Number)}
      {@const b = ln.to.split(':').map(Number)}
      <line
        x1={x(a[1])} y1={y(a[0])} x2={x(b[1])} y2={y(b[0])}
        class="guide" marker-end="url(#arrow)"
      />
    {/each}
  </svg>
</div>

<style>
  .scroll { overflow-x: auto; padding-bottom: 6px; }
  .selbar {
    display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
    color: var(--muted); font-size: 0.78rem; margin-bottom: 6px;
  }
  .export { display: flex; gap: 6px; margin-left: auto; }
  .selbar button { font-size: 0.72rem; padding: 3px 9px; }
  .marquee { fill: none; stroke: var(--accent); stroke-width: 2; stroke-dasharray: 6 4; pointer-events: none; }
  /* Grows to fill the column; below min-width the neck scrolls rather than
     shrinking the dots into illegibility. */
  svg { display: block; width: calc(100% * var(--neck-scale, 1)); min-width: calc(1040px * var(--neck-scale, 1)); font-family: var(--font-mono); user-select: none; }
  .edge, .fretnum, .capo { fill: var(--muted); font-size: 11px; }
  .fretnum.on { fill: var(--accent); font-weight: 700; }
  .fretzone { cursor: pointer; }
  .fretzone:hover { fill: var(--accent); opacity: 0.07; }
  .dot { cursor: pointer; }
  .dot.faded { opacity: 0.8; }
  /* Dark, not var(--ink): ink flips in dark mode but the wood behind it doesn't.
     An open or dashed dot is filled with the panel colour, which flips too, so it keeps the ink. */
  .dot.faded .lbl:not(.ink) { fill: #26221c; }
  .dot.ghost { opacity: 0.4; }
  .dot.ghost:hover { opacity: 0.95; }
  .dot.outline { opacity: 0.7; }
  .guide { stroke: var(--accent); stroke-width: 2.5; opacity: 0.9; pointer-events: none; }
  .dot:hover { filter: brightness(1.15); }
  .dot:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .lbl { fill: #fff; font-size: 11px; font-weight: 700; paint-order: stroke; }
  .lbl.ink { fill: var(--ink); font-size: 10px; }
  .mute { fill: var(--inlay); font-size: 18px; font-weight: 700; pointer-events: none; }
  .badge { fill: var(--ink); font-size: 8px; font-weight: 700; }

  /* On paper the whole neck shrinks to the page width: nothing can scroll there (TICKET-035). */
  @media print {
    .selbar, .warn, .marquee { display: none; }
    .scroll { overflow: visible; }
    svg { min-width: 0; }
  }
</style>
