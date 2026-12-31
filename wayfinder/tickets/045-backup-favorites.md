---
id: TICKET-045
title: Back up and restore favorites
label: wayfinder:task
status: closed
assignee: null
blocked_by: [TICKET-032]
map: null
---

Favorites live only in one browser's `localStorage`. Let people keep a file and move to another
device.

## What to build

- In `Favorites.svelte`: "Export" and "Import" buttons. Export is disabled when there is nothing to
  save.
- Export downloads `guitar-map-backup-YYYY-MM-DD.json` containing
  `{ app: 'guitar-map', version: 1, favorites, customTunings }`. Settings and the session are left
  out.
- New `src/lib/backup.ts`, pure: `parseBackup(text)` returns
  `{ favorites, customTunings, skipped } | null`, and `mergeBackup(store, backup)` returns the new
  lists plus counts.
- Validate each favorite with `parseSnapshot` (TICKET-032) plus a non-empty string `id` and `name`
  (name cut to 200 characters). Skip and count bad entries; do not reject the whole file for them.
  Return `null` only if the file is not a Guitar Map backup, or its version is newer than 1. Refuse
  files over 5 MB.
- Import **merges, never replaces**. Same `id` and same content: skip. Same `id` but different
  content: add it under a new id. Custom tunings are matched by their strings; on a match the
  existing name wins.
- Report through `role="status"`: "Added 12 favorites and 2 tunings. 3 were already here, 1 could
  not be read." Over `SOFT_CAP` show the usual warning, but do not block.
- Reset the file input afterwards, so the same file can be chosen again.

## Out of scope

Cloud sync, accounts, automatic backups, importing other apps' formats.

## Acceptance criteria

- [x] Export then import into an empty store gives identical favorites and tunings
- [x] Importing the same file twice adds nothing the second time
- [x] An `id` clash with different content keeps both
- [x] One corrupt entry among good ones is skipped and counted
- [x] Not JSON, wrong `app`, `version: 2` and an empty file are refused with a clear message, and the
      store is unchanged
- [x] Imported data is plain (`structuredClone` works on it), as `store.test.ts` requires elsewhere

## Working rules (unattended run)

- The decisions above are settled by the project owner: treat them as already answered, do not
  reopen them. A local choice the ticket leaves open: take the smallest option and note it. A
  load-bearing one: use the factory's decision protocol, not a guess.
- Stay inside this ticket's scope. No new runtime dependency, no backend, UI copy in English.
- Old data must keep loading: `Store.version` stays `1`, new stored fields are optional.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and
  name each one in the notes; an unexplained test change counts as weakening.
- Put logic in pure functions with Vitest tests beside the module (`src/lib/*.test.ts`);
  components' markup through `svelte/server` `render`. What needs a real browser gets a Playwright
  test under `e2e/`, using `e2e/fixtures.ts`.
- "Manual checks", where present, are for a human. Implement the behaviour, but do not tick them and
  do not fail or park the work because they have no automated test.

## Done when

- [x] Every acceptance criterion above is met and proven by a test or a command
- [x] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [x] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [x] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`

## Resolution

**What changed**

- `src/lib/backup.ts` writes the backup file (`backupText`, `backupFileName`), reads an untrusted one
  (`parseBackup`), merges it (`mergeBackup`) and words the result (`importReport`).
- `Favorites.svelte` has **Export** and **Import** buttons on all four tabs. An import reports through
  `role="status"`; a file that is refused gives a message and changes nothing.
- The `SOFT_CAP` sentence is `capWarning` in `store.svelte.ts`, shared by saving and importing.

**Decisions taken**

- "Same content" is the whole view: tuning, content, window, labels and display, but not the name. A
  favorite that is already here keeps its current name.
- When an imported `id` is taken, the entry is skipped if a favorite saved before the import has the same
  view, under any `id`; otherwise it is added under a new one. So a second import adds nothing after a clash
  either. An entry whose `id` is free is always added. A repeat of the same `id` and view within the file is skipped.
- A tuning with the strings of a preset is not added and counts as already here. A tuning without a name
  gets its automatic label.
- Any `version` other than `1` is refused, `0` included, since no other version was ever written.
- The date in the file name is the local one.
- Export is disabled only when there are neither favorites nor custom tunings.
- The report uses the singular for 1, always names both added counts, even 0, and leaves out the
  "already here" and "could not be read" parts when they are 0.
- A file the browser fails to read gives "This file could not be read."

**Known limits**

- A rename made on the other device is not brought over.
- After a clash, deleting the original and importing again, or passing backups back and forth, can leave
  two favorites with the same view. Nothing is lost.
- A very large import may not survive a refresh if the browser's storage is full.
- The browser tests cover only Chromium. The download, shared with the image export, frees its file right
  after the click, which has not been tried in Safari.

**Existing tests changed on purpose:** none.

**Manual checks still open:** none; the brief lists none.
