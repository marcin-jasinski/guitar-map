/**
 * Turns a `Content` selection into what the fretboard actually draws, and into
 * the notes audio plays. Keeping this pure keeps `Fretboard.svelte` dumb: it
 * renders whatever pitch classes it is handed.
 */
import { identifyFrets } from './identify';
import type { Content, Display, LabelMode } from './store.svelte';
import {
  bassOptions,
  chordNotes,
  diatonicChords,
  fretMidi,
  lastFret,
  notePc,
  pitchFromMidi,
  requiredTones,
  scaleNotes,
  type FretWindow,
  type Note,
  type Role,
  type Tuning,
} from './theory';

export type Dot = {
  name: string;
  label: string;
  /** One colour normally; 2–3 when chords share the note in overlay (§9). */
  colors: string[];
  faded: boolean;
  /** Non-colour cue for overlay chord identity, e.g. "1·3" (§9). */
  badge: string;
  /** Spoken role, for the ARIA label. */
  role: string;
  /** Progression-tab overlays, all pitch-class-level, all default off (spec §4.7):
   *  §3's exception note, §6's held common tone, §4.5's dashed next-chord ghost. */
  warnRing?: boolean;
  cutRing?: boolean;
  outline?: boolean;
};

export const ROLE_COLOR: Record<Role, string> = {
  root: 'var(--c-root)',
  '3rd': 'var(--c-triad)',
  '5th': 'var(--c-fifth)',
  '7th': 'var(--c-seventh)',
  other: 'var(--c-ext)',
};

/** Overlay chord-identity hues (§9): distinguishable under the common colour
 *  vision deficiencies, and always paired with a numeric badge so identity is
 *  never carried by colour alone. */
export const CHORD_COLORS = ['var(--c-ch1)', 'var(--c-ch2)', 'var(--c-ch3)'];

const label = (n: Note, mode: LabelMode) =>
  mode === 'names' ? n.name : mode === 'degrees' ? n.degree : n.interval;

/** Overlay locks labels to note names, chord/arpeggio have no scale-degree context to
 *  number against (§3, §9), and Identify has no root at all (TICKET-036). */
export function effectiveLabelMode(content: Content, mode: LabelMode): LabelMode {
  if (content.kind === 'identify' || (content.kind === 'chord' && content.slots.length > 1)) return 'names';
  if (content.kind !== 'scale' && mode === 'degrees') return 'names';
  return mode;
}

export function noteMap(content: Content, mode: LabelMode): Map<number, Dot> {
  const m = effectiveLabelMode(content, mode);
  const dots = new Map<number, Dot>();
  const put = (n: Note, colors: string[], faded: boolean, badge = '') =>
    dots.set(n.pc, { name: n.name, label: label(n, m), colors, faded, badge, role: n.interval });

  if (content.kind === 'scale') {
    const chord = content.degree
      ? diatonicChords(content.root, content.scale, content.sevenths ? 4 : 3)[content.degree - 1]
      : undefined;
    const highlit = new Set(chord?.notes.map((n) => n.pc));

    for (const n of scaleNotes(content.root, content.scale)) {
      // With a degree selected the scale fades back; without one it keeps its own
      // interval colours (§3, §7).
      const inChord = chord ? highlit.has(n.pc) : true;
      put(n, [inChord ? ROLE_COLOR[n.role] : 'var(--c-scale)'], !inChord);
    }
    // Re-key the chord's notes to root/3rd/5th/7th of the *chord* (§7, TICKET-038).
    for (const n of chord?.notes ?? []) put(n, [ROLE_COLOR[n.role]], false);
    return dots;
  }

  if (content.kind === 'arpeggio') {
    // An arpeggio renders identically to a single chord (§2) — only playback differs.
    for (const n of chordNotes(content.root, content.chord)) put(n, [ROLE_COLOR[n.role]], false);
    return dots;
  }

  if (content.kind === 'identify') {
    // Neutral, and all twelve: any note may be under a finger (TICKET-036).
    // `identifyDots` replaces these once the frets have a chord name.
    for (let pc = 0; pc < 12; pc++) {
      const { note } = pitchFromMidi(pc);
      dots.set(pc, { name: note, label: note, colors: [ROLE_COLOR.other], faded: false, badge: '', role: 'note' });
    }
    return dots;
  }

  // The progression tab computes its own dots (progression.ts).
  if (content.kind !== 'chord') return dots;

  if (content.slots.length === 1) {
    const { root, type, bass } = content.slots[0];
    for (const n of chordNotes(root, type)) put(n, [ROLE_COLOR[n.role]], false);
    // The bass is marked with a badge, not a colour, so a chord tone in the bass
    // says both things at once: C/E stays the 3rd's colour and gains the B. A
    // foreign bass belongs to no triad, so it draws as any other non-chord tone
    // rather than borrowing the colour of the degree it happens to sit on
    // (§9 — a cue is never carried by colour alone). Marking is pitch-class
    // level like every other cue here: all E's badge, not only the lowest.
    if (bass !== undefined) {
      const n = bassOptions(root, type)[bass];
      const existing = dots.get(n.pc);
      if (existing) existing.badge = 'B';
      else put(n, [ROLE_COLOR.other], false, 'B');
    }
    return dots;
  }

  // Overlay: colour encodes chord identity, and a shared note splits its fill
  // between the chords that contribute it (§9).
  const owners = new Map<number, { note: Note; slots: number[] }>();
  content.slots.forEach((slot, i) => {
    for (const n of chordNotes(slot.root, slot.type)) {
      const entry = owners.get(n.pc) ?? { note: n, slots: [] };
      entry.slots.push(i);
      owners.set(n.pc, entry);
    }
  });
  for (const { note, slots } of owners.values()) {
    dots.set(note.pc, {
      name: note.name,
      label: note.name,
      colors: slots.map((i) => CHORD_COLORS[i]),
      faded: false,
      badge: slots.map((i) => i + 1).join('·'),
      role: slots.length > 1 ? `shared by chords ${slots.map((i) => i + 1).join(' and ')}` : `chord ${slots[0] + 1}`,
    });
  }
  return dots;
}

/** The dots of an Identify view: the best match drawn as that chord, or neutral ones without a match (TICKET-036). */
export function identifyDots(tuning: Tuning, frets: (number | null)[]): Map<number, Dot> {
  const best = identifyFrets(tuning, frets)[0];
  return noteMap(best ? { kind: 'chord', slots: [best] } : { kind: 'identify', frets }, 'names');
}

// ---- which board positions to draw ---------------------------------------------

export const cellKey = (string: number, fret: number) => `${string}:${fret}`;
export const parseCell = (key: string) => key.split(':').map(Number) as [string: number, fret: number];

const NO_GHOSTS: ReadonlyMap<string, number> = new Map();

/** A rectangle of neck dragged out on the board; inclusive at both ends. */
export type NeckSelection = { fromString: number; toString: number; fromFret: number; toFret: number };

/** `null` selects the whole neck, so callers can pass the drawn cells straight through. */
export function inSelection(sel: NeckSelection | null, key: string): boolean {
  if (!sel) return true;
  const [s, f] = parseCell(key);
  return s >= sel.fromString && s <= sel.toString && f >= sel.fromFret && f <= sel.toFret;
}

/** Every pitch the board is currently drawing, ascending. Playback reads this
 *  rather than the fret window, so a shape stepped up the neck sounds where it
 *  is drawn — the window is untouched in voicing and octave modes. */
export const cellMidis = (tuning: Tuning, cells: ReadonlySet<string>) =>
  [...cells]
    .map((k) => fretMidi(tuning, ...parseCell(k)))
    .sort((a, b) => a - b);

/** A run of strings stopped at one fret by a single finger. */
export type Barre = { fret: number; from: number; to: number };
/** Read-only, because `chordVoicings` hands the same boards to every caller. */
export type Board = {
  readonly cells: ReadonlySet<string>;
  readonly barre: Readonly<Barre> | null;
  /** Chord tones the chosen voicing leaves out: optional ones, or any where the
   *  neck has no shape with every required tone (TICKET-037). Saying so beats
   *  quietly showing a lie. */
  readonly omits: readonly string[];
  /** Other roots the octave view could start from, as cell → anchor index.
   *  Drawn faintly: they say "the shape also lives here" without competing
   *  with the shape you actually asked for. */
  readonly ghosts: ReadonlyMap<string, number>;
};

export const contentRoot = (c: Content) =>
  c.kind === 'chord' ? c.slots[0].root
  : c.kind === 'progression' ? c.key.root
  // Set frets have no root: only a safe value, never shown (TICKET-036).
  : c.kind === 'identify' ? 'C'
  : c.root;

/** A root the octave view can start from: a real place to put your finger. */
export type Anchor = { string: number; fret: number; midi: number };

/**
 * Every root position on the neck, ascending. Roots are gathered from every
 * string, and two roots at the same pitch on different strings are both kept —
 * they start different shapes, so they are genuinely different places to begin.
 */
export function rootAnchors(tuning: Tuning, content: Content): Anchor[] {
  const pc = notePc(contentRoot(content));
  const out: Anchor[] = [];
  const last = lastFret(tuning);
  for (let string = 0; string < tuning.strings.length; string++) {
    for (let fret = 0; fret <= last; fret++) {
      const midi = fretMidi(tuning, string, fret);
      if (midi % 12 === pc) out.push({ string, fret, midi });
    }
  }
  return out.sort((a, b) => a.midi - b.midi || a.string - b.string);
}

/** How a hand covers a scale: at most three notes per string, within reach. */
const NOTES_PER_STRING = 3;
const REACH = 4;

/**
 * The path from `anchor` up. With `stretch`, a string whose hand is full keeps
 * the notes that no later string can play, however many and however far.
 */
function walk(
  tuning: Tuning,
  dots: Map<number, Dot>,
  anchor: Anchor,
  octaves: number,
  stretch: boolean,
): Set<string> {
  const cells = new Set<string>();
  const open = (s: number) => fretMidi(tuning, s, 0);
  const last = lastFret(tuning);
  const top = anchor.midi + 12 * octaves;

  let string = anchor.string;
  let placed = 0;
  let first = anchor.fret;

  const canPlay = (s: number, midi: number) => midi >= open(s) && midi - open(s) <= last;
  const fits = (s: number, midi: number) => {
    if (!canPlay(s, midi)) return false;
    if (placed === 0) return true;
    return placed < NOTES_PER_STRING && midi - open(s) - first <= REACH;
  };
  const onlyHere = (s: number, midi: number) =>
    canPlay(s, midi) && !tuning.strings.some((_, later) => later > s && canPlay(later, midi));

  for (let midi = anchor.midi; midi <= top; midi++) {
    if (!dots.has(midi % 12)) continue;
    while (!fits(string, midi) && string + 1 < tuning.strings.length) {
      if (stretch && onlyHere(string, midi)) break;
      string++;
      placed = 0;
    }
    if (!canPlay(string, midi)) break;
    const fret = midi - open(string);
    if (placed === 0) first = fret;
    cells.add(cellKey(string, fret));
    placed++;
  }
  return cells;
}

const reaches = (tuning: Tuning, cells: ReadonlySet<string>, midi: number) =>
  cellMidis(tuning, cells).includes(midi);

/**
 * One ascending path from a single root, not every position in the pitch range.
 * Each pitch is placed once, staying on a string until the hand is full or the
 * reach is spent, which is what produces the familiar two-and-three-notes-per-
 * string shape rather than a cloud of duplicates. Only if that stops before the
 * last octave closes does a string take extra notes (TICKET-042).
 */
export function octavePath(
  tuning: Tuning,
  dots: Map<number, Dot>,
  anchor: Anchor,
  octaves: number,
): Set<string> {
  const path = walk(tuning, dots, anchor, octaves, false);
  if (reaches(tuning, path, anchor.midi + 12 * octaves)) return path;
  return walk(tuning, dots, anchor, octaves, true);
}

/**
 * Anchors whose path actually completes the requested octaves on this neck.
 * Stretched paths count only if no root has a path within reach: a favorite stores
 * an index into this list, so a list that works must not grow (TICKET-042).
 */
export function usableAnchors(
  tuning: Tuning,
  content: Content,
  dots: Map<number, Dot>,
  octaves: number,
): Anchor[] {
  // `display` is shared by the tabs, but set frets are not a path from a root (TICKET-036).
  if (content.kind === 'identify') return [];
  const all = rootAnchors(tuning, content);
  const complete = (stretch: boolean) =>
    all.filter((a) => reaches(tuning, walk(tuning, dots, a, octaves, stretch), a.midi + 12 * octaves));
  const inReach = complete(false);
  if (inReach.length) return inReach;
  const stretched = complete(true);
  return stretched.length ? stretched : all;
}

const clampIndex = (i: number, len: number) => Math.max(0, Math.min(len - 1, i));

/** Fret span a hand can cover, and the most fingers it has. */
const MAX_SPAN = 5;
const MAX_FINGERS = 4;

/**
 * What makes one playable shape better than another. A chord missing a defining
 * tone is more wrong than a chord in inversion, so completeness outweighs having
 * the root in the bass; both outweigh simply covering more strings.
 */
const COMPLETE = 80;
const ROOT_IN_BASS = 40;
const PER_STRING = 10;
const PER_FINGER = 8;
const PER_FRET_OF_SPAN = 4;

/**
 * Which `(string, fret)` positions get a dot. `noteMap` decides what a pitch
 * class *looks* like; this decides *where* it appears.
 *
 * `display.anchor` indexes whichever list the current view steps through:
 * chord voicings, or root positions in octave mode.
 */
export function board(
  tuning: Tuning,
  win: FretWindow,
  content: Content,
  dots: Map<number, Dot>,
  display: Display,
): Board {
  const strings = tuning.strings.length;
  const last = lastFret(tuning);
  const cells = new Set<string>();

  // The frets are the shape, whatever Show says on the other tabs (TICKET-036).
  if (content.kind === 'identify') {
    content.frets.forEach((f, s) => f !== null && cells.add(cellKey(s, f)));
    return { cells, barre: null, omits: [], ghosts: NO_GHOSTS };
  }

  if (display.mode === 'whole') {
    for (let s = 0; s < strings; s++) {
      for (let f = 0; f <= last; f++) {
        if (dots.has(fretMidi(tuning, s, f) % 12)) cells.add(cellKey(s, f));
      }
    }
    return { cells, barre: null, omits: [], ghosts: NO_GHOSTS };
  }

  // A single chord is a shape to hold, so it steps through voicings rather than
  // sliding a window that often returns the same shape twice.
  if (content.kind === 'chord' && content.slots.length === 1) {
    const { root, type, bass } = content.slots[0];
    const bassPc = bass === undefined ? undefined : bassOptions(root, type)[bass].pc;
    const shapes = chordVoicings(tuning, dots, notePc(root), requiredTones(root, type), bassPc);
    // A bass can be unreachable — the empty board is the honest answer, and the
    // caller says so rather than drawing a shape that isn't the chord.
    return (
      shapes[clampIndex(display.anchor, shapes.length)] ??
      { cells, barre: null, omits: [], ghosts: NO_GHOSTS }
    );
  }

  if (display.mode === 'octaves') {
    const anchors = usableAnchors(tuning, content, dots, display.octaves);
    const index = clampIndex(display.anchor, anchors.length);
    const anchor = anchors[index];
    if (!anchor) return { cells, barre: null, omits: [], ghosts: NO_GHOSTS };

    const path = octavePath(tuning, dots, anchor, display.octaves);
    const ghosts = new Map<string, number>();
    anchors.forEach((a, i) => {
      const key = cellKey(a.string, a.fret);
      // A root already on the path is drawn for real; no ghost competes with it.
      if (i !== index && !path.has(key)) ghosts.set(key, i);
    });
    return { cells: path, barre: null, omits: [], ghosts };
  }

  const hi = Math.min(last, win.startFret + win.width - 1);
  for (let s = 0; s < strings; s++) {
    for (let f = win.startFret; f <= hi; f++) {
      if (dots.has(fretMidi(tuning, s, f) % 12)) cells.add(cellKey(s, f));
    }
  }
  return { cells, barre: null, omits: [], ghosts: NO_GHOSTS };
}

/** Chord tones with no cell sounding them, by name. */
function missing(tuning: Tuning, cells: ReadonlySet<string>, dots: Map<number, Dot>): string[] {
  const sounded = new Set(cellMidis(tuning, cells).map((m) => m % 12));
  return [...dots.entries()].filter(([pc]) => !sounded.has(pc)).map(([, d]) => d.name);
}

/** `null` at a string means it is not played. */
type Shape = (number | null)[];

/**
 * Work out how the shape is held: the lowest fretted position barres if two or
 * more strings share it, which is what lets a 6-string shape need only 4 fingers.
 * A barre crosses neither an open nor a muted string, since the finger would stop it.
 *
 * Where that gives no barre, one finger may still lie across the top strings above
 * the lowest fret: a partial barre, as in `x-3-2-3-3-3` (TICKET-032 §4).
 */
export function fingering(shape: Shape): { fingers: number; barre: Barre | null } {
  const fretted = shape
    .map((fret, string) => ({ fret, string }))
    .filter((x): x is { fret: number; string: number } => x.fret !== null && x.fret > 0);
  if (!fretted.length) return { fingers: 0, barre: null };

  const low = Math.min(...fretted.map((x) => x.fret));
  const atLow = fretted.filter((x) => x.fret === low);
  if (atLow.length < 2) return partialBarre(shape, low, fretted.length);

  const from = Math.min(...atLow.map((x) => x.string));
  const to = Math.max(...atLow.map((x) => x.string));
  for (let s = from; s <= to; s++) {
    if (shape[s] === 0 || shape[s] === null) return partialBarre(shape, low, fretted.length);
  }

  const above = fretted.filter((x) => x.fret > low).length;
  return { fingers: 1 + above, barre: { fret: low, from, to } };
}

/**
 * One finger across a run of strings at the same fret, or one finger per fretted
 * string if there is no such run. The run must end on the instrument's highest
 * string and lie above the lowest fretted fret: without either condition, standard
 * barre chords lose to worse shapes (TICKET-032 §4).
 */
function partialBarre(shape: Shape, low: number, fretted: number): { fingers: number; barre: Barre | null } {
  const to = shape.length - 1;
  const fret = shape[to];
  let from = to;
  while (from > 0 && shape[from - 1] === fret) from--;
  if (fret === null || fret <= low || from === to) return { fingers: fretted, barre: null };
  return { fingers: fretted - (to - from), barre: { fret, from, to } };
}

/** The most strings a shape with a muted string inside it may play (TICKET-032 §4). */
const MAX_PLAYED_WITH_MUTE = 4;

/**
 * Search every combination of one-note-per-string (or muted) inside the window
 * and keep the most playable one; on equal scores the first one found wins.
 * `prune` skips branches in which no shape can meet the hard requirements. It
 * never changes the result, only the time (TICKET-037).
 *
 * Hard requirements — the root and every `required` pitch class must sound
 * (TICKET-037), the played strings must be adjacent
 * (no muted string in the middle), and the shape must fit one hand. `oneMute`
 * searches the other kind of shape instead: exactly one muted string between
 * played ones, few strings and none of them open (TICKET-032 §4). A slash
 * chord adds one: `bassPc` must be the lowest note sounding. That is the whole
 * content of the chord, so it is a filter and not a bonus — a preference would
 * quietly hand back plain shapes for a window where no slash voicing exists
 * (TICKET-029).
 */
function voicing(
  tuning: Tuning,
  win: FretWindow,
  dots: Map<number, Dot>,
  rootPc: number,
  required: number[],
  bassPc: number | undefined,
  oneMute: boolean,
  prune: boolean,
): Board | null {
  const strings = tuning.strings.length;
  const hi = Math.min(lastFret(tuning), win.startFret + win.width - 1);
  const mutesAllowed = oneMute ? 1 : 0;

  const options: Shape[] = [];
  for (let s = 0; s < strings; s++) {
    const opts: (number | null)[] = [null];
    for (let f = oneMute ? Math.max(1, win.startFret) : win.startFret; f <= hi; f++) {
      if (dots.has(fretMidi(tuning, s, f) % 12)) opts.push(f);
    }
    options.push(opts);
  }

  let best: { shape: Shape; barre: Barre | null; score: number } | null = null;
  const shape: Shape = new Array(strings).fill(null);

  const consider = () => {
    const played = shape.map((f, s) => (f === null ? -1 : s)).filter((s) => s >= 0);
    if (played.length < 3) return;
    const interiorMutes = played.at(-1)! - played[0] + 1 - played.length;
    if (interiorMutes !== mutesAllowed) return;
    if (oneMute && played.length > MAX_PLAYED_WITH_MUTE) return;

    const midis = played.map((s) => fretMidi(tuning, s, shape[s]!));
    const pcs = midis.map((m) => m % 12);
    if (!pcs.includes(rootPc) || !required.every((pc) => pcs.includes(pc))) return;

    // Lowest by pitch, not by string index: a custom tuning may run out of
    // ascending order (tuningWarnings only warns), and then the two disagree.
    const lowPc = Math.min(...midis) % 12;
    if (bassPc !== undefined && lowPc !== bassPc) return;

    const frets = played.map((s) => shape[s]!).filter((f) => f > 0);
    const span = frets.length ? Math.max(...frets) - Math.min(...frets) : 0;
    if (span > MAX_SPAN) return;

    const { fingers, barre } = fingering(shape);
    if (fingers > MAX_FINGERS) return;

    const score =
      (dots.size === new Set(pcs).size ? COMPLETE : 0) +
      // Subsumed once a bass is set: the bottom note is already pinned, so the
      // bonus would only reward the one chord that slashes to its own root.
      (bassPc === undefined && lowPc === rootPc ? ROOT_IN_BASS : 0) +
      PER_STRING * played.length -
      PER_FINGER * fingers -
      PER_FRET_OF_SPAN * span;

    if (!best || score > best.score) best = { shape: [...shape], barre, score };
  };

  // What the strings below `s` already settle: how many are played, the last of
  // them, the muted strings between them, and the lowest and highest fretted fret.
  const walk = (s: number, played: number, last: number, mutes: number, low: number, high: number) => {
    if (s === strings) return consider();
    for (const option of options[s]) {
      shape[s] = option;
      if (option === null) {
        walk(s + 1, played, last, mutes, low, high);
        continue;
      }
      // A muted string lies inside the shape only once a higher string is played.
      const inside = played ? mutes + s - last - 1 : 0;
      const lowest = option > 0 ? Math.min(low, option) : low;
      const highest = option > 0 ? Math.max(high, option) : high;
      if (
        prune &&
        (inside > mutesAllowed ||
          (oneMute && played === MAX_PLAYED_WITH_MUTE) ||
          highest - lowest > MAX_SPAN)
      ) continue;
      walk(s + 1, played + 1, s, inside, lowest, highest);
    }
    shape[s] = null;
  };
  walk(0, 0, -1, 0, Infinity, -Infinity);

  if (!best) return null;

  const chosen: { shape: Shape; barre: Barre | null } = best;
  const cells = new Set<string>();
  chosen.shape.forEach((f, s) => f !== null && cells.add(cellKey(s, f)));
  return { cells, barre: chosen.barre, omits: missing(tuning, cells, dots), ghosts: NO_GHOSTS };
}

/** The hand span a voicing search looks through at one time. */
const VOICING_WINDOW = 5;

/**
 * Every distinct playable shape for a chord, low to high. Sliding a search
 * window up the neck and discarding repeats gives the handful of real voicings
 * — which is what a chord view wants to step through, since nudging a window
 * by one fret usually returns the very same shape.
 *
 * Each window offers its best shape with adjacent strings. A chord with four or
 * more pitch classes, or with no 5th, also gets the best one with a single muted
 * string inside, such as the G7 shell `3-x-3-4-x-x`; plain triads would only fill
 * up with near-duplicates (TICKET-032 §4).
 *
 * Only shapes that sound every pitch class in `required` are offered. Where the
 * whole neck has none, the search repeats without that filter, and each shape's
 * `omits` names what is missing (TICKET-037).
 *
 * This is the search itself; callers want `chordVoicings`, which remembers its
 * results. Tests turn `prune` off to compare with the plain search.
 */
export function findVoicings(
  tuning: Tuning,
  dots: Map<number, Dot>,
  rootPc: number,
  required: number[],
  bassPc?: number,
  prune = true,
): Board[] {
  // A foreign bass counts as a pitch class on purpose (CONTEXT.md, Slash chord). It
  // cannot pass for a 5th, because it already makes the size 4+.
  const hasFifth = [6, 7, 8].some((i) => dots.has((rootPc + i) % 12));
  const oneMute = dots.size >= 4 || !hasFifth;
  const seen = new Set<string>();
  const out: Board[] = [];
  const last = lastFret(tuning);
  for (let startFret = 0; startFret + VOICING_WINDOW - 1 <= last; startFret++) {
    for (const mute of oneMute ? [false, true] : [false]) {
      const found = voicing(tuning, { startFret, width: VOICING_WINDOW }, dots, rootPc, required, bassPc, mute, prune);
      if (!found) continue;
      const key = [...found.cells].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(found);
    }
  }
  return out.length || !required.length ? out : findVoicings(tuning, dots, rootPc, [], bassPc, prune);
}

/** Recent results of `chordVoicings`, oldest first. */
const voicingMemo = new Map<string, readonly Board[]>();
const MAX_MEMO = 200;

/**
 * `findVoicings`, remembering the last `MAX_MEMO` results, so an edit to a
 * progression does not search every chord again (TICKET-037). Callers share the
 * results and must not change them.
 *
 * The key holds the names of the tones as well as their pitch classes: F♯7 and
 * G♭7 have the same shapes, but `omits` spells the missing tone differently. It holds
 * the last fret too: a capo gives the open pitches of a higher tuning, but a shorter
 * neck (TICKET-041).
 */
export function chordVoicings(
  tuning: Tuning,
  dots: Map<number, Dot>,
  rootPc: number,
  required: number[],
  bassPc?: number,
): readonly Board[] {
  const key = JSON.stringify([
    tuning.strings.map((_, s) => fretMidi(tuning, s, 0)),
    lastFret(tuning),
    [...dots].map(([pc, d]) => [pc, d.name]),
    rootPc,
    required,
    bassPc ?? null,
  ]);
  const known = voicingMemo.get(key);
  if (known) return known;

  // In the app `tuning` is a `$state` proxy, and the search reads it so often that a
  // plain copy halves its time. The key above has read every string and the capo, so a
  // change of tuning still redraws.
  const plain: Tuning = {
    strings: tuning.strings.map(({ note, octave }) => ({ note, octave })),
    capo: tuning.capo,
  };
  const found = findVoicings(plain, dots, rootPc, required, bassPc);
  if (voicingMemo.size >= MAX_MEMO) voicingMemo.delete(voicingMemo.keys().next().value!);
  voicingMemo.set(key, found);
  return found;
}

// ---- playback note selection (§6) ---------------------------------------------

/**
 * One voicing of the chord, taken from what the board is drawing: the lowest
 * chord tone on each string, at most one per string, ascending.
 *
 * Reading the cells rather than the window is what makes playback follow the
 * position — in voicing mode the cells *are* the shape, so the strum is the
 * shape; in position or whole mode it is one note per string in the drawn
 * region. A window was only ever right for one of the three.
 */
export function chordVoicing(
  tuning: Tuning,
  cells: ReadonlySet<string>,
  root: string,
  type: string,
  bass?: number,
): number[] {
  const pcs = new Set(chordNotes(root, type).map((n) => n.pc));
  // A foreign bass is not a chord tone, so without this it is drawn and never
  // heard: you would see D♯/E♯ and the strum would sound plain D♯.
  if (bass !== undefined) pcs.add(bassOptions(root, type)[bass].pc);
  const lowest = new Map<number, number>();
  for (const key of cells) {
    const [s, f] = parseCell(key);
    if (!pcs.has(fretMidi(tuning, s, f) % 12)) continue;
    if (f < (lowest.get(s) ?? Infinity)) lowest.set(s, f);
  }
  return [...lowest].map(([s, f]) => fretMidi(tuning, s, f)).sort((a, b) => a - b);
}

/** What a scale or arpeggio plays: exactly the distinct pitches drawn, ascending.
 *  The whole neck is too much to run, so there it is one octave from the lowest root. */
export function playedPitches(tuning: Tuning, cells: ReadonlySet<string>, rootPc: number, whole: boolean): number[] {
  const midis = [...new Set(cellMidis(tuning, cells))];
  const lo = midis.find((m) => m % 12 === rootPc);
  return whole && lo !== undefined ? midis.filter((m) => m >= lo && m <= lo + 12) : midis;
}
