/**
 * Favorites + auto-collected custom tunings in localStorage (spec §8).
 * A favorite is a full, self-contained view snapshot — the tuning is embedded,
 * not referenced, so loading one always restores exactly what was saved.
 */
import {
  CHORDS,
  LAST_FRET,
  PRESET_TUNINGS,
  ROOTS,
  SCALES,
  SPELLED_ROOTS,
  autoLabel,
  chordSymbol,
  fretNumber,
  lastFret,
  shapeRoot,
  tuningTitle,
  type FretWindow,
  type Pitch,
  type Tuning,
} from './theory';
import { identifyFrets } from './identify';
import {
  BEATS_PER_BAR,
  MAX_BEATS,
  MAX_BPM,
  MIN_BPM,
  PROG_CAP,
  numeralOf,
  voicingReadout,
  type BeatsPerBar,
  type Chord,
  type Deg,
  type Key,
  type Tonality,
} from './progression';

/** `bass` is a slash chord's bass, in semitones above the root (TICKET-029).
 *  Absent means no slash. Only honoured for a lone slot — an overlay has no
 *  shape for a bass to be the bottom of, so a bass set before a second chord was
 *  added is kept but ignored until you drop back to one. */
export type ChordSlot = { root: string; type: string; bass?: number };

export type Content =
  /** `sevenths` makes the degree chips 7th chords; absent means triads (TICKET-038). */
  | { kind: 'scale'; root: string; scale: string; degree: number | null; sevenths?: boolean }
  | { kind: 'arpeggio'; root: string; chord: string }
  | { kind: 'chord'; slots: ChordSlot[] }
  /** Absent `bpm` and `beatsPerBar` mean the defaults in `progression.ts` (TICKET-033). */
  | { kind: 'progression'; key: Key; chords: Chord[]; step: number; bpm?: number; beatsPerBar?: BeatsPerBar }
  /** One fret per string of the tuning, low to high; `null` is a muted string (TICKET-036). */
  | { kind: 'identify'; frets: (number | null)[] };

/** The progression variant, for the tab component and persistence (§7). */
export type ProgressionContent = Extract<Content, { kind: 'progression' }>;

export type LabelMode = 'names' | 'degrees' | 'intervals';

/**
 * How much of the neck to draw.
 * - `position` — the 4–6 fret window; a single chord thins to a fingering.
 * - `octaves` — 1–3 full octaves upward from one root occurrence, `anchor`
 *   indexing the root pitches found across every string.
 * - `whole` — every occurrence, all 25 frets, no emphasis.
 */
export type Display = {
  mode: 'position' | 'octaves' | 'whole';
  octaves: number;
  anchor: number;
};

export type Favorite = {
  id: string;
  name: string;
  tuning: Tuning;
  content: Content;
  /** Optional: the progression and Identify tabs use none of these, so their favorites
   *  omit them (§7, TICKET-036). Existing favorites all carry both, so nothing breaks. */
  window?: FretWindow;
  labelMode?: LabelMode;
  /** Optional so favorites saved before display modes existed still load. */
  display?: Display;
};

/** A view on its own: a favorite before it is given an id and a name. */
export type Snapshot = Omit<Favorite, 'id' | 'name'>;

/** Preferences of the player, never part of a view. Absent until the player first sets one (TICKET-040). */
export type Settings = { lefty?: boolean };

export type Store = { version: 1; favorites: Favorite[]; customTunings: Tuning[]; settings?: Settings };

const KEY = 'guitar-map/v1';
const SESSION_KEY = 'guitar-map/session';
export const SOFT_CAP = 50;

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Store) : null;
    if (parsed?.version === 1) return parsed;
  } catch {
    // Corrupt or unavailable storage is not worth losing the app over.
  }
  return { version: 1, favorites: [], customTunings: [] };
}

export const store = $state<Store>(load());

/** Whether the neck is drawn mirrored. Stored data is unchecked, so only `true` counts (TICKET-040). */
export const isLefty = () => store.settings?.lefty === true;

export const setLefty = (lefty: boolean) => {
  store.settings = { ...store.settings, lefty };
};

$effect.root(() => {
  $effect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      // Quota or private mode — the session still works, it just won't persist.
    }
  });
});

/** `C major · I – iv – V7/V – V7`, truncating past four chords with `…` (§7). */
function describeProgression(c: ProgressionContent): string {
  const nums = c.chords.map((ch) => numeralOf(c.key, ch));
  const shown = nums.slice(0, 4).join(' – ') + (nums.length > 4 ? ' …' : '');
  return `${c.key.root} ${c.key.tonality}${nums.length ? ` · ${shown}` : ''}`;
}

/** The capo only matters for Identify, whose text is its frets. */
export const describeContent = (c: Content, capo?: number): string =>
  c.kind === 'scale' ? `${c.root} ${c.scale}`
  : c.kind === 'arpeggio' ? `${chordSymbol(c.root, c.chord)} arpeggio`
  : c.kind === 'chord' ?
    c.slots.map((s) => chordSymbol(s.root, s.type, c.slots.length === 1 ? s.bass : undefined)).join(' + ')
  : c.kind === 'identify' ? voicingReadout(c.frets, capo)
  : describeProgression(c);

/** What a capo adds to the heading, ` · G shape, capo 2`: the shape the player holds (TICKET-041). */
export const describeShape = (c: Content, capo?: number): string => {
  if (!capo || c.kind === 'progression' || c.kind === 'identify') return '';
  const shape =
    c.kind === 'scale' ? shapeRoot(c.root, capo)
    : c.kind === 'arpeggio' ? chordSymbol(shapeRoot(c.root, capo), c.chord)
    : c.slots
        .map((s) => chordSymbol(shapeRoot(s.root, capo), s.type, c.slots.length === 1 ? s.bass : undefined))
        .join(' + ');
  return ` · ${shape} shape${c.kind === 'chord' && c.slots.length > 1 ? 's' : ''}, capo ${capo}`;
};

/** For a text with no chord name beside it: the best match goes in front of an Identify view's frets (TICKET-036). */
export const describeView = (content: Content, tuning: Tuning): string => {
  const best = content.kind === 'identify' ? identifyFrets(tuning, content.frets)[0] : undefined;
  const text = describeContent(content, tuning.capo);
  return best ? `${chordSymbol(best.root, best.type, best.bass)} (${text})` : text;
};

export const favoriteName = (f: Snapshot) => {
  const parts = [describeView(f.content, f.tuning), tuningTitle(f.tuning)];
  // The fret range is meaningless for a progression and for Identify, which have no window (§7).
  if (f.content.kind !== 'progression' && f.content.kind !== 'identify' && f.window) {
    parts.push(`frets ${fretNumber(f.tuning, f.window.startFret)}–${fretNumber(f.tuning, f.window.startFret + f.window.width - 1)}`);
  }
  return parts.join(' — ');
};

/**
 * Everything entering the store gets flattened to plain data here rather than at
 * each call site. `structuredClone` throws on a `$state` proxy, so a caller that
 * forgot to snapshot used to fail silently; `$state.snapshot` deep-copies both
 * proxied and plain values, so callers can hand over whatever they hold.
 */
const plain = <T>(value: T): T => $state.snapshot(value) as T;

/** The soft warning over `SOFT_CAP` favorites; saving and importing go on regardless. */
export const capWarning = (count: number): string | null =>
  count > SOFT_CAP
    ? `You have ${count} favorites — over the ${SOFT_CAP} suggested. Consider deleting a few.`
    : null;

export function addFavorite(snapshot: Snapshot): string | null {
  store.favorites.push({
    ...plain(snapshot),
    id: crypto.randomUUID(),
    name: favoriteName(snapshot),
  });
  // A favorite embeds its tuning, but the tuning is also collected separately so
  // it shows up in the picker on its own (§8).
  collectTuning(snapshot.tuning);
  return capWarning(store.favorites.length);
}

const key = (t: Tuning) => JSON.stringify(t.strings);

/**
 * Collect a custom tuning into the persisted picker list. Called on an explicit
 * save and when a favorite is saved — not on every edit, since §5 keeps
 * unsaved custom tunings session-only. The capo is left out: the list holds
 * strings and names only, and a view keeps its own capo (TICKET-041).
 *
 * Returns false when the strings are already a built-in preset and nothing was
 * stored, so the caller can say as much instead of leaving a Save button that
 * looks broken.
 */
export function collectTuning(t: Tuning): boolean {
  const named: Tuning = { name: t.name || autoLabel(t), strings: plain(t.strings) };

  const existing = store.customTunings.find((x) => key(x) === key(named));
  if (existing) {
    existing.name = named.name; // saving the same strings again is how you rename
    return true;
  }
  if (PRESET_TUNINGS.some((x) => key(x) === key(named))) return false;

  store.customTunings.push(named);
  return true;
}

// ---- untrusted snapshots (TICKET-032 §3) --------------------------------------

const LABEL_MODES: readonly LabelMode[] = ['names', 'degrees', 'intervals'];
const DISPLAY_MODES: readonly Display['mode'][] = ['position', 'octaves', 'whole'];
const TONALITIES: readonly Tonality[] = ['major', 'minor'];

const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isOneOf = <T extends string | number>(options: readonly T[], v: unknown): v is T =>
  options.includes(v as T);
/** Own keys only: `in` or an index lookup would accept `constructor`. */
const isKeyOf = (table: object, v: unknown): v is string =>
  typeof v === 'string' && Object.hasOwn(table, v);

const asRecord = (raw: unknown): Record<string, unknown> | null =>
  typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null;

/** Each item parsed, or `null` if the length or any one item is wrong. */
function parseList<T>(raw: unknown, min: number, max: number, parse: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(raw) || raw.length < min || raw.length > max) return null;
  const out: T[] = [];
  for (const item of raw) {
    const parsed = parse(item);
    if (parsed === null) return null;
    out.push(parsed);
  }
  return out;
}

/** An `undefined` field is absent, which is valid; anything else has to parse. */
const parseOptional = <T>(raw: unknown, parse: (value: unknown) => T | null): T | null | undefined =>
  raw === undefined ? undefined : parse(raw);

function parsePitch(raw: unknown): Pitch | null {
  const p = asRecord(raw);
  if (!p || !isOneOf(ROOTS, p.note) || !isInt(p.octave, 0, 8)) return null;
  return { note: p.note, octave: p.octave };
}

export function parseTuning(raw: unknown): Tuning | null {
  const t = asRecord(raw);
  if (!t || (t.name !== undefined && typeof t.name !== 'string')) return null;
  if (t.capo !== undefined && !isInt(t.capo, 1, 11)) return null;
  const strings = parseList(t.strings, 4, 8, parsePitch);
  return (
    strings && {
      ...(t.name !== undefined && { name: t.name }),
      strings,
      ...(t.capo !== undefined && { capo: t.capo }),
    }
  );
}

function parseSlot(raw: unknown): ChordSlot | null {
  const s = asRecord(raw);
  if (!s || typeof s.root !== 'string' || !SPELLED_ROOTS.has(s.root) || !isKeyOf(CHORDS, s.type)) return null;
  if (s.bass !== undefined && !isInt(s.bass, 0, 11)) return null;
  return { root: s.root, type: s.type, ...(s.bass !== undefined && { bass: s.bass }) };
}

function parseDeg(raw: unknown): Deg | null {
  const d = asRecord(raw);
  if (!d || !isInt(d.degree, 1, 7)) return null;
  if (d.alter !== undefined && d.alter !== -1 && d.alter !== 1) return null;
  return { degree: d.degree, ...(d.alter !== undefined && { alter: d.alter }) };
}

/** One fret per string. Form only: whether they fit the tuning is for the caller to say. */
function parseFrets(raw: unknown): (number | null)[] | null {
  if (!Array.isArray(raw) || raw.length < 4 || raw.length > 8) return null;
  const frets: unknown[] = [...raw];
  return frets.every((fret) => fret === null || isInt(fret, 0, LAST_FRET)) ? (frets as (number | null)[]) : null;
}

function parseChordEntry(raw: unknown): Chord | null {
  const ch = asRecord(raw);
  const deg = parseDeg(raw);
  if (!ch || !deg || !isKeyOf(CHORDS, ch.quality)) return null;
  const of = parseOptional(ch.of, parseDeg);
  // A pin that does not fit the tuning is kept on purpose: going back to the old
  // tuning revives it (TICKET-032 §5).
  const pin = parseOptional(ch.pin, parseFrets);
  if (of === null || pin === null) return null;
  if (ch.beats !== undefined && !isInt(ch.beats, 1, MAX_BEATS)) return null;
  return {
    ...deg,
    quality: ch.quality,
    ...(of && { of }),
    ...(pin && { pin }),
    ...(ch.beats !== undefined && { beats: ch.beats }),
  };
}

function parseContent(raw: unknown): Content | null {
  const c = asRecord(raw);
  switch (c?.kind) {
    case 'scale':
      if (!isOneOf(ROOTS, c.root) || !isKeyOf(SCALES, c.scale)) return null;
      if (c.degree !== null && !isInt(c.degree, 1, 7)) return null;
      if (c.sevenths !== undefined && typeof c.sevenths !== 'boolean') return null;
      return {
        kind: 'scale',
        root: c.root,
        scale: c.scale,
        degree: c.degree,
        ...(c.sevenths !== undefined && { sevenths: c.sevenths }),
      };
    case 'arpeggio':
      if (!isOneOf(ROOTS, c.root) || !isKeyOf(CHORDS, c.chord)) return null;
      return { kind: 'arpeggio', root: c.root, chord: c.chord };
    case 'chord': {
      const slots = parseList(c.slots, 1, 3, parseSlot);
      return slots && { kind: 'chord', slots };
    }
    case 'progression': {
      const k = asRecord(c.key);
      if (!k || !isOneOf(ROOTS, k.root) || !isOneOf(TONALITIES, k.tonality)) return null;
      const chords = parseList(c.chords, 0, PROG_CAP, parseChordEntry);
      // Removing the last chord leaves an empty list at step 0, which is valid.
      if (!chords || !isInt(c.step, 0, Math.max(0, chords.length - 1))) return null;
      if (c.bpm !== undefined && !isInt(c.bpm, MIN_BPM, MAX_BPM)) return null;
      if (c.beatsPerBar !== undefined && !isOneOf(BEATS_PER_BAR, c.beatsPerBar)) return null;
      return {
        kind: 'progression',
        key: { root: k.root, tonality: k.tonality },
        chords,
        step: c.step,
        ...(c.bpm !== undefined && { bpm: c.bpm }),
        ...(c.beatsPerBar !== undefined && { beatsPerBar: c.beatsPerBar }),
      };
    }
    case 'identify': {
      const frets = parseFrets(c.frets);
      return frets && { kind: 'identify', frets };
    }
    default:
      return null;
  }
}

/** `last` is the last fret of the view's tuning, so a capo shortens the neck here too (TICKET-041). */
function parseWindow(raw: unknown, last: number): FretWindow | null {
  const w = asRecord(raw);
  if (!w || !isInt(w.width, 4, 6) || !isInt(w.startFret, 0, last - w.width + 1)) return null;
  return { startFret: w.startFret, width: w.width };
}

const parseLabelMode = (raw: unknown): LabelMode | null => (isOneOf(LABEL_MODES, raw) ? raw : null);

/** `anchor` has no upper bound here: the views clamp it to the roots they find. */
function parseDisplay(raw: unknown): Display | null {
  const d = asRecord(raw);
  if (!d || !isOneOf(DISPLAY_MODES, d.mode) || !isInt(d.octaves, 1, 3) || !isInt(d.anchor, 0, Infinity)) return null;
  return { mode: d.mode, octaves: d.octaves, anchor: d.anchor };
}

/**
 * Parsed JSON from outside the app → a view snapshot safe to load, or `null` if
 * any part of it is invalid; it never throws. The result is a fresh object with
 * only the known fields, sharing nothing with `raw` (TICKET-032 §3).
 */
export function parseSnapshot(raw: unknown): Snapshot | null {
  const s = asRecord(raw);
  if (!s) return null;
  const tuning = parseTuning(s.tuning);
  if (!tuning) return null;
  const last = lastFret(tuning);
  const content = parseContent(s.content);
  const window = parseOptional(s.window, (w) => parseWindow(w, last));
  const labelMode = parseOptional(s.labelMode, parseLabelMode);
  const display = parseOptional(s.display, parseDisplay);
  if (!content || window === null || labelMode === null || display === null) return null;
  // Unlike a pin, these frets are the whole view, so they have to fit its tuning (TICKET-036).
  if (content.kind === 'identify') {
    if (content.frets.length !== tuning.strings.length) return null;
    if (content.frets.some((fret) => fret !== null && fret > last)) return null;
  }
  return {
    tuning,
    content,
    ...(window && { window }),
    ...(labelMode && { labelMode }),
    ...(display && { display }),
  };
}

// ---- the last active view (TICKET-032 §3) -------------------------------------

/** The view to restore after a refresh, or `null` if there is none worth trusting. */
export function loadSession(): Snapshot | null {
  try {
    return parseSnapshot(JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null'));
  } catch {
    // Corrupt or unavailable storage: start from the default view.
    return null;
  }
}

export function saveSession(snapshot: Snapshot): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // Quota or private mode — a refresh just won't bring the view back.
  }
}
