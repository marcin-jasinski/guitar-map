/**
 * The backup file: the saved favorites and custom tunings as JSON, read back as
 * untrusted data and merged into what is already saved (TICKET-045).
 */
import { parseSnapshot, parseTuning, type Favorite, type Store } from './store.svelte';
import { PRESET_TUNINGS, autoLabel, type Tuning } from './theory';

const APP = 'guitar-map';
const VERSION = 1;
/** In code points, so that a `𝄫` is never split. */
const MAX_NAME = 200;

/** What a backup file holds; `skipped` counts the entries that could not be read. */
export type Backup = { favorites: Favorite[]; customTunings: Tuning[]; skipped: number };

export type Merged = {
  favorites: Favorite[];
  customTunings: Tuning[];
  added: { favorites: number; customTunings: number };
  /** Favorites and tunings together, as the status line reports them. */
  already: number;
};

export const backupText = ({ favorites, customTunings }: Store): string =>
  JSON.stringify({ app: APP, version: VERSION, favorites, customTunings });

/** Dated by the player's own calendar; `toISOString` would give the UTC day. */
export function backupFileName(date: Date): string {
  const pad = (n: number, length = 2) => String(n).padStart(length, '0');
  return `guitar-map-backup-${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

function parseFavorite(raw: unknown): Favorite | null {
  const snapshot = parseSnapshot(raw);
  if (!snapshot) return null;
  const { id, name } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || !id || typeof name !== 'string' || !name) return null;
  return { id, name: [...name].slice(0, MAX_NAME).join(''), ...snapshot };
}

/** The readable entries of a backup file, or `null` if it is not one this version can read; never throws. */
export function parseBackup(text: string): Backup | null {
  let file: Record<string, unknown> | null;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (file?.app !== APP || file.version !== VERSION) return null;
  if (!Array.isArray(file.favorites) || !Array.isArray(file.customTunings)) return null;
  const favorites = file.favorites.map(parseFavorite).filter((f) => f !== null);
  const customTunings = file.customTunings.map(parseTuning).filter((t) => t !== null);
  const skipped = file.favorites.length + file.customTunings.length - favorites.length - customTunings.length;
  return { favorites, customTunings, skipped };
}

/** What makes two favorites the same: the whole view, but not the id or the name.
 *  Saved favorites are not validated on load, so both sides are put in the form
 *  `parseSnapshot` returns; `null` is an unreadable one, which equals nothing. */
const viewKey = (raw: unknown): string | null => {
  const snapshot = parseSnapshot(raw);
  return snapshot && JSON.stringify(snapshot);
};

/** Tunings are matched by their strings alone, in the same canonical form. */
const stringsKey = (raw: unknown): string | null => {
  const tuning = parseTuning(raw);
  return tuning && JSON.stringify(tuning.strings);
};

/**
 * The saved lists with a backup added to them. It never replaces or removes
 * anything, and changes neither argument (TICKET-045).
 */
export function mergeBackup(store: Store, backup: Backup): Merged {
  let already = 0;

  const favorites = [...store.favorites];
  const ids = new Set(favorites.map((f) => f.id));
  // Only the views from before this import: two entries of one file may share a
  // view under different ids, and both are kept.
  const here = new Set(favorites.map(viewKey));
  const seen = new Set<string>();
  for (const favorite of backup.favorites) {
    const view = viewKey(favorite);
    const entry = JSON.stringify([favorite.id, view]);
    // A taken id with a view saved under any id: an earlier import of this same
    // clash gave its copy a new id, so the id alone would not find it.
    if (seen.has(entry) || (ids.has(favorite.id) && here.has(view))) {
      already++;
      continue;
    }
    seen.add(entry);
    const added = ids.has(favorite.id) ? { ...favorite, id: crypto.randomUUID() } : favorite;
    ids.add(added.id);
    favorites.push(added);
  }

  const customTunings = [...store.customTunings];
  const known = new Set([...PRESET_TUNINGS, ...customTunings].map(stringsKey));
  for (const tuning of backup.customTunings) {
    const strings = stringsKey(tuning);
    if (known.has(strings)) {
      already++;
      continue;
    }
    known.add(strings);
    // Without a capo, as `collectTuning` saves them (TICKET-041).
    customTunings.push({ name: tuning.name || autoLabel(tuning), strings: tuning.strings });
  }

  return {
    favorites,
    customTunings,
    added: {
      favorites: favorites.length - store.favorites.length,
      customTunings: customTunings.length - store.customTunings.length,
    },
    already,
  };
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** What an import did, for the status line: "Added 12 favorites and 2 tunings. 3 were already here, 1 could not be read." */
export function importReport({ added, already }: Pick<Merged, 'added' | 'already'>, skipped: number): string {
  const left = [
    ...(already ? [`${already} ${already === 1 ? 'was' : 'were'} already here`] : []),
    ...(skipped ? [`${skipped} could not be read`] : []),
  ];
  const report = `Added ${counted(added.favorites, 'favorite')} and ${counted(added.customTunings, 'tuning')}.`;
  return left.length ? `${report} ${left.join(', ')}.` : report;
}
