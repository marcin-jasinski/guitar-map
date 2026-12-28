---
id: TICKET-045
title: Back up and restore favorites
label: wayfinder:task
status: open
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

- [ ] Export then import into an empty store gives identical favorites and tunings
- [ ] Importing the same file twice adds nothing the second time
- [ ] An `id` clash with different content keeps both
- [ ] One corrupt entry among good ones is skipped and counted
- [ ] Not JSON, wrong `app`, `version: 2` and an empty file are refused with a clear message, and the
      store is unchanged
- [ ] Imported data is plain (`structuredClone` works on it), as `store.test.ts` requires elsewhere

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

- [ ] Every acceptance criterion above is met and proven by a test or a command
- [ ] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [ ] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [ ] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`
