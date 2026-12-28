---
id: P2-06
title: Parse backup files and merge them into the favorites
status: done
plan_tasks: [2.5]
decisions: [D01, D02]
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: d9d5fa7
fix_rounds: 0
---
## Goal
`src/lib/backup.ts` holds the pure logic of the backup file: write it, read an untrusted one, and merge it into the saved
favorites and custom tunings without replacing or duplicating anything. No UI yet: P2-07 adds the buttons.

## Context
- `src/lib/store.svelte.ts`: `Store = { version: 1; favorites: Favorite[]; customTunings: Tuning[] }`;
  `Favorite` = `id`, `name` and a `Snapshot` (`tuning`, `content`, optional `window`, `labelMode`, `display`).
- `parseSnapshot(raw): Snapshot | null` there validates untrusted data. It returns a fresh plain object with only the known fields in a
  fixed key order, so `JSON.stringify` of its result is a canonical form. `parseTuning(raw): Tuning | null` does the same for
  a tuning but is private: export it.
- `collectTuning` matches custom tunings by their strings, names an unnamed one with `autoLabel`, and never stores one whose
  strings equal a `PRESET_TUNINGS` entry.
- Saved favorites are **not** validated on load. They may have `undefined` fields, another key order, or be unreadable.
- `Favorites.svelte` lists favorites keyed by `fav.id`, so two equal ids would break the list.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/045-backup-favorites.md` is the project owner's settled decision; it beats the older
  specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-045` where the reason is in the brief.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; `SCALES` and `CHORDS`
  keys are never renamed.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser
  behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- No existing test should need a change. If one does because of deliberate new behaviour, name it in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
**D01, what "same content" means** (`docs/factory/phase-2/decisions/D01-same-content-and-name.md`)
- Decision: "content" is the whole view, i.e. the `Snapshot`, without `id` and `name`. Compare both sides through
  `parseSnapshot`. An imported favorite with the same `id` and the same view is skipped and counted as "already here", whatever
  its name; the stored favorite, name included, stays unchanged.
- Implementation notes:
  - Private helper: `const viewKey = (f: unknown): string | null => { const s = parseSnapshot(f); return s && JSON.stringify(s); }`
  - `null` equals nothing. Keep an unreadable stored favorite in the result unchanged, and treat an imported entry with its `id` as a clash.
  - `tuning.name` is part of the view: compare it as `parseSnapshot` returns it.
  - Cut an imported `name` to 200 only when building the imported `Favorite`; never cut a stored name.

**D02, clashing ids** (`docs/factory/phase-2/decisions/D02-second-import-of-a-clash.md`)
- Decision: when an imported favorite's `id` is already taken, skip it and count it as "already here" if any favorite that was in the
  store *before this import* has the same view, under any id. Otherwise add it under a new `crypto.randomUUID()`, keeping its
  name. An entry whose `id` is not taken is always added unchanged. An entry that repeats an earlier entry of the same file (same
  `id`, same view) is also skipped and counted as "already here".
- Implementation notes. Follow this sketch in `mergeBackup`:
  ```ts
  const favorites = [...store.favorites];
  const ids = new Set(favorites.map((f) => f.id));
  const here = new Set(store.favorites.map(viewKey)); // before the import; never add to it
  const seen = new Set<string>();                     // id + view of the file's own entries
  let already = 0;
  for (const fav of backup.favorites) {
    const k = viewKey(fav);                           // never null: parseBackup validated it
    const entry = JSON.stringify([fav.id, k]);
    if (seen.has(entry) || (ids.has(fav.id) && here.has(k))) { already++; continue; }
    seen.add(entry);
    const added = ids.has(fav.id) ? { ...fav, id: crypto.randomUUID() } : fav;
    ids.add(added.id);
    favorites.push(added);
  }
  ```
  An unreadable stored favorite puts `null` in `here`; no imported entry has a `null` key, so it matches nothing. Do not change `store` or `backup`.

**The brief decides**
- The file is `guitar-map-backup-YYYY-MM-DD.json` with `{ app: 'guitar-map', version: 1, favorites, customTunings }`. No settings, no session.
- `parseBackup(text)` returns `{ favorites, customTunings, skipped } | null`; `mergeBackup(store, backup)` returns the new lists plus counts.
- Validate each favorite with `parseSnapshot` plus a non-empty string `id` and `name` (name cut to 200 characters). Skip and count bad
  entries. Return `null` only if the file is not a Guitar Map backup, or its version is newer than 1.
- Custom tunings are matched by their strings; on a match the existing name wins.

**Local choices already taken (smallest option)**
- "Not a Guitar Map backup" also covers a missing or non-numeric `version`, and `favorites` or `customTunings` that is not an array.
- `skipped` and "already here" each count favorites and tunings together, as in the brief's status line. "Added" is counted separately for each.
- An imported tuning equal to a preset, or to an earlier one in the file, counts as already here. An unnamed one gets `autoLabel`.
- Importing a favorite does not collect its tuning; the file lists custom tunings itself.
- Cut names by code point (`[...name]`), so `𝄫` is never split.

Implementation notes:
- Compare tuning strings in canonical form, through `parseTuning` on both sides. Keep unreadable stored tunings.
- Also add the two pure helpers export needs: the file text from a `Store`, and the file name from a `Date`. Use the local date, not `toISOString()`, which is UTC.

## Acceptance criteria
- [x] AC1 (TICKET-045): export then import into an empty store gives identical favorites and tunings.
- [x] AC2 (TICKET-045): importing the same file twice adds nothing the second time.
- [x] AC3 (TICKET-045): an `id` clash with different content keeps both, with unique ids.
- [x] AC4 (TICKET-045): one corrupt entry among good ones is skipped and counted, for favorites and for tunings.
- [x] AC5 (TICKET-045): `parseBackup` returns `null`, without throwing, for text that is not JSON, a wrong `app`, `version: 2` and an empty file.
- [x] AC6 (TICKET-045): imported data is plain: `structuredClone` works on it.
- [x] AC7 (D01): the listed D01 cases hold (see Test plan).
- [x] AC8 (D02): the listed D02 cases hold (see Test plan).
- [x] AC9 (TICKET-045): a tuning whose strings are already stored keeps the stored name; one equal to a preset is not added; both count as already here.
- [x] AC10: the file text holds only `app`, `version`, `favorites` and `customTunings`, and the file name uses the local date.
- [x] AC11: `mergeBackup` changes neither argument.
- [x] AC12: `CONTEXT.md` (module map, and a "Backup" glossary entry with the merge rule) and `README.md` (file table) name
      `src/lib/backup.ts`. Task 2.5 is ticked in `docs/plan.md`.

## Test plan
All in Vitest, `src/lib/backup.test.ts` (new), except AC12 (read the diff). "Twice" = merge the same file into the first result.
- AC1–AC6, AC9–AC11: one focused test each. AC1 uses the real file-text helper and covers every content kind. For AC10, use a
  date late in the evening, such as `new Date(2026, 0, 5, 23, 30)`.
- AC7:
  - rename a favorite, merge the older backup: 0 added, counted as already here, new name kept;
  - a stored name over 200 characters, export and re-import: 0 added, stored name still full length;
  - same `id`, only `tuning` or only `window` different: both kept;
  - other key order and `display: undefined` on the stored side: counts as the same;
  - an unreadable stored favorite with the same `id`: kept unchanged, and the imported one is added.
- AC8:
  - store `a:X`, file `a:Y`, twice: first adds 1 under a new id, second adds 0 and counts 1 already here;
  - the same, with the added copy renamed in between: second adds 0;
  - store `a:X`, file `[b:Y, a:Y]` and `[a:Y, b:Y]`, twice: both added, second adds 0;
  - file `[a:X, a:Y]` into an empty store, twice: two favorites, unique ids, second adds 0;
  - store `a:X`, file `[a:Y, a:Y]`: 1 added, 1 already here;
  - unknown id whose view is stored under another id: added;
  - empty store, file with two same-view favorites under different ids: both kept, list identical to the file;
  - unreadable stored `a`, file `a:Y`, twice: second adds 0.

## Files likely touched
- `src/lib/backup.ts` (new), `src/lib/backup.test.ts` (new)
- `src/lib/store.svelte.ts` (export `parseTuning`)
- `CONTEXT.md`, `README.md`, `docs/plan.md`

## Out of scope
- Buttons, file input, download, status text, the 5 MB limit and `docs/USER_GUIDE.md` (P2-07).
- Validating or repairing the stored favorites; changing `load()`, `addFavorite` or `collectTuning`.
- A new id format or a stored origin id. Removing same-view favorites that have different ids.

## Notes
- Accepted limits (D02), none of which loses data: if the original `a` is deleted and the file imported again, its view returns under
  `a` beside the earlier copy; passing backups between two devices after a clash can add a same-view twin.
- Decided: any `version` other than `1` is refused, including `0`, because no other version was ever written.
- AC mapping (tester, round 1; tests in `src/lib/backup.test.ts`):
  - AC1: 'export then import into an empty store gives identical favorites and tunings'
  - AC2: 'importing the same file twice adds nothing the second time'
  - AC3: 'an id clash with a different %s keeps both, with unique ids'
  - AC4: 'a corrupt favorite among good ones is skipped and counted', 'a corrupt tuning among good ones is skipped and counted, together with favorites'
  - AC5: 'a file that is not a backup is null: %s' (version 0 row added by tester)
  - AC6: 'imported data is plain, with the known fields only'
  - AC7: the D01 block ('renamed since the backup', 'over 200 characters', 'different %s', 'another key order', 'unreadable stored favorite')
  - AC8: the D02 block ('a clash imported twice' through 'two favorites of one file'), plus 'unreadable stored favorite'
  - AC9: 'a tuning with stored strings keeps the stored name, and a preset is not added'
  - AC10: 'the file holds the app, the version and the two lists only', 'the file name has the local date' (+ tester's two time-zone rows, which also work on a UTC machine)
  - AC11: 'merging changes neither the store nor the backup'
  - AC12: diff read: `CONTEXT.md` module map and Backup entry, `README.md` file table, `docs/plan.md` 2.5 ticked
