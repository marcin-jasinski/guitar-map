---
id: P2-07
title: Export and import favorites from the panel, and close TICKET-045
status: done
plan_tasks: [2.6]
decisions: [D01, D02]
spec: []
worker: implementer
depends_on: [P2-02, P2-04, P2-06]
size: M
issue:
commit: 4711fce
fix_rounds: 0
---
## Goal
The favorites panel has Export, which downloads a backup file, and Import, which merges one and reports what happened. People
can move their favorites and custom tunings to another device. As the last ticket of the brief, this one also closes TICKET-045.

## Context
- `src/lib/backup.ts` (P2-06) is pure: `parseBackup(text)` → `{ favorites, customTunings, skipped } | null`,
  `mergeBackup(store, backup)` → new lists plus counts, and helpers for the file's text and name. Read it for the exact names.
- `src/lib/export.ts` (P2-04) has `downloadBlob(blob, filename)`.
- `src/lib/Favorites.svelte` has "★ Save this view", "Copy link" (P2-02), their messages and the list. It is rendered on every
  tab, by `App.svelte` and `Progression.svelte`.
- `src/lib/store.svelte.ts`: `store` is a `$state` object that saves itself to `localStorage` under `guitar-map/v1`. `addFavorite`
  returns the warning text when there are more than `SOFT_CAP` (50) favorites.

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
Both decisions are implemented in `mergeBackup` (P2-06). This ticket must not work around them, and explains them to people:
- **D01:** an imported favorite with the same `id` and the same view (tuning, content, window, labels, display) is skipped and counted
  as "already here", whatever its name; the stored favorite, name included, stays unchanged. Implementation note: the user
  guide says that for a favorite that is already here, import keeps its current name.
- **D02:** when an imported `id` is taken, the entry is skipped if a favorite stored before this import has the same view, and otherwise added
  under a new id. Implementation note: the user guide has one sentence that importing the same file again adds nothing. Do
  not promise this after favorites were deleted: those come back.

**The brief decides**
- "Export" and "Import" buttons in `Favorites.svelte`. Export is disabled when there is nothing to save.
- Export downloads `guitar-map-backup-YYYY-MM-DD.json`. Refuse files over 5 MB on import.
- Report through `role="status"`: "Added 12 favorites and 2 tunings. 3 were already here, 1 could not be read."
- Over `SOFT_CAP` show the usual warning, but do not block.
- Reset the file input afterwards, so the same file can be chosen again.

**Local choices already taken (smallest option)**
- "Nothing to save" means no favorites **and** no custom tunings.
- The report uses the singular for 1 ("1 favorite", "1 was already here") and leaves out the "already here" and "could not be read" parts when they are 0.
- Refusal messages: "This file is not a Guitar Map backup, or it comes from a newer version." and "This file is too large. The limit is 5 MB."

Implementation notes:
- Check `file.size` against 5 × 1024 × 1024 before reading the file. A failed read also gives a message, not an unhandled rejection.
- Pass `mergeBackup` a plain copy, `$state.snapshot(store)`, then assign both new lists to `store`. On a refusal assign nothing.
- Make the report a pure function in `backup.ts`. Move the `SOFT_CAP` sentence into one exported function in `store.svelte.ts`, used by
  `addFavorite` and by the import; its text does not change.
- Import can be a real `<button>` that clicks a hidden `<input type="file" accept=".json,application/json">` with an accessible name. Set its `value` to `''` after every attempt, refused ones included.
- A new action in the panel replaces the previous message, as P2-02 set up.

## Acceptance criteria
- [x] AC1 (TICKET-045): Export downloads `guitar-map-backup-YYYY-MM-DD.json`. Importing it into an empty browser gives identical favorites and custom tunings, and they are still there after a refresh.
- [x] AC2 (TICKET-045): importing the same file twice, choosing the same file again, adds nothing the second time and says so.
- [x] AC3 (TICKET-045): a file with one corrupt entry among good ones imports the good ones and reports one that could not be read.
- [x] AC4 (TICKET-045): not JSON, wrong `app`, `version: 2`, an empty file and a file over 5 MB are refused with a clear message, and the store is unchanged.
- [x] AC5 (TICKET-045): Export is disabled when there are no favorites and no custom tunings, and enabled when there is either.
- [x] AC6 (TICKET-045): the report is a `role="status"` line worded as above, with correct singular and plural.
- [x] AC7 (TICKET-045): an import that ends over `SOFT_CAP` adds everything and also shows the usual warning.
- [x] AC8 (TICKET-045): imported data in the store is plain once snapshotted: `structuredClone` works on it, and an imported favorite loads its view.
- [x] AC9 (D01, D02): `docs/USER_GUIDE.md` describes Export and Import: what the file holds, that import merges, that a favorite already here keeps
      its current name, and that importing the same file again adds nothing while deleted favorites come back. The `Favorites.svelte` rows in `CONTEXT.md` and `README.md` mention backup.
- [x] AC10 (brief, "Done when"): `wayfinder/tickets/045-backup-favorites.md` has its proven boxes ticked, ends with `## Resolution` (what
      changed, decisions taken, manual checks still open) and has `status: closed`. Task 2.6 is ticked in `docs/plan.md`.
- [x] AC11 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Playwright, `e2e/backup.spec.ts` (new), two or three tests:
  - AC1, AC2, AC5, AC8: save two views, one with a custom tuning. Export with `page.waitForEvent('download')`. Import in a second
    `browser.newContext()` (same `**/_vercel/**` route as the fixture) and compare the `guitar-map/v1` values. Import the same
    file again, load an imported favorite, then reload.
  - AC3, AC4: `setInputFiles` with in-memory buffers `{ name, mimeType, buffer }`; compare `guitar-map/v1` before and after each refusal.
- Vitest, `src/lib/backup.test.ts`: AC6 (0, 1 and several of each count). AC7: Vitest in `src/lib/store.test.ts` for the shared
  warning function, and one e2e check with a 51-favorite file that both lines show.
- AC9, AC10: read the diff. AC11: run the gate.

## Files likely touched
- `src/lib/Favorites.svelte`
- `src/lib/backup.ts`, `src/lib/backup.test.ts`, `src/lib/store.svelte.ts`, `src/lib/store.test.ts`
- `e2e/backup.spec.ts` (new)
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md`, `wayfinder/tickets/045-backup-favorites.md`

## Out of scope
- Cloud sync, accounts, automatic backups, other apps' formats, drag and drop of files, an undo for import.
- Settings or the session in the file. Changing the merge rules of P2-06.
- Reporting a full `localStorage`: the store ignores that today, and stays so.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.
- A map pointer for the brief (`map: null`), and other briefs.

## Notes
For the Resolution, check against the code and the Notes of P2-06, and include:
- Decisions: D01 (same content = the whole view; the existing name wins) and D02 (clashing ids), plus the local choices of P2-06 and this ticket.
- Known limits: a rename made on the other device is not brought over; after a clash, deleting the original or passing backups back
  and forth can leave two favorites with the same view; a very large import may not survive a refresh if the browser's storage is full.
- Manual checks: the brief lists none.
- From the P2-04 review (unproven, not filed as a finding): `downloadBlob` revokes the blob URL after `setTimeout(…, 0)`, which may be too early in Safari; the browser tests cover only Chromium. This ticket reuses it.
- Decided: the report always names both added counts, even when 0 ("Added 0 favorites and 0 tunings."), because that is what says that nothing was added.
- Decided: a failed read says "This file could not be read.", because the ticket asks for a message but gives no text.
- Decided: Export and Import are in a second row, because an existing browser test pins the first row to "Save" and "Copy link".
- The browser test compares the saved lists parsed, not as text: an import writes the same fields in another key order.
- AC mapping (test round 1). B = `e2e/backup.spec.ts`: T1 "a backup moves favorites and tunings...", T2 "good entries are imported past a corrupt one...", T3 "an import over the soft cap...".
  - AC1: B T1 (file name, identical lists in a second context, reload).
  - AC2: B T1 (second import adds 0; the input is emptied, assertion added by the tester).
  - AC3: B T2.
  - AC4: B T2 (refusals leave storage unchanged; exactly 5 MB accepted; the tester added the failed-read case).
  - AC5: B T1 (disabled, enabled with favorites, enabled with tunings only).
  - AC6: `backup.test.ts` "the report for ..."; role=status in B T1-T3.
  - AC7: B T3; `store.test.ts` "only more favorites than the soft cap give the warning...".
  - AC8: `backup.test.ts` "imported data is plain, with the known fields only"; B T1 loads an imported favorite.
  - AC9, AC10: read from the diff (`USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `plan.md`, brief 045).
  - AC11: gate run in round 1.

### Deferred findings
- standards/S1 nit 0.5 CONTEXT.md:39: The `src/lib/backup.ts` row of the module map lists the module's functions but omits `importReport`, which this change adds.
- From the review (existing limit, not filed): `TuningPicker.svelte` finds a tuning by name, so an imported custom tuning with the name of a stored one but other strings is listed, but choosing it selects the first one.
