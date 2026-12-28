---
id: P1-03
title: Restore the last active view after a refresh
status: ready
plan_tasks: [1.3]
decisions: []
spec: []
worker: implementer
depends_on: [P1-01, P1-02]
size: M
issue:
commit:
fix_rounds: 0
---
## Goal
A page refresh brings back the active tab as it was: tuning, content, and for the scale, chord and
arpeggio tabs also window, labels and display. Missing, corrupt or unavailable session data gives
today's default view, with no error.

## Context
- `src/App.svelte` initialises `tuning`, `tab`, `content`, `win`, `labelMode` and `display` from constants: standard
  tuning, the scale tab on C Major (Ionian), window `{ startFret: 5, width: 5 }`, `'names'`, and
  `{ mode: 'position', octaves: 1, anchor: 0 }`. Its `snapshot()` returns the active view as plain data and omits
  window, labels and display for a progression. `loadFavorite()` shows the fallbacks used when they are absent.
- P1-02 added `Snapshot` and `parseSnapshot(raw: unknown): Snapshot | null` to `src/lib/store.svelte.ts`. It validates
  everything and never throws.
- In the same file, `load()` and the `$effect.root` below it show the pattern for guarded storage: `try`/`catch`
  around every read and write. Favorites live under `guitar-map/v1`.
- `src/App.test.ts` renders App with `svelte/server`, where there is no `localStorage` and effects do not run.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/032-bug-fixes.md` is the project owner's settled decision; it beats the older
  specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-032 §N` where the reason is in the brief.
- No new runtime dependency, no backend. `Store.version` stays `1`; `SCALES` and `CHORDS` keys are never renamed.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server`
  `render`; browser behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries.
- Change an existing test only where named below; list each changed test in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
No panel decision applies. Brief §3 decides:
- Store the active snapshot under its own key, `guitar-map/session`, debounced by about 300 ms. Do not put it in `Store`.
- On startup use it if it parses, else today's defaults. Only the active tab is restored; the others start at their defaults.
- Storage may be missing (server render, private mode): guard reads and writes as `load()` does.
- `App.test.ts` must still render the default view.

Local choices already taken (smallest option):
- No flush on `pagehide`: a change made less than about 300 ms before a refresh may be lost.
- Two browser tabs share the key; the last write wins.

Implementation notes:
- Put the guarded read and write in `store.svelte.ts`, for example `loadSession(): Snapshot | null` (read,
  `JSON.parse`, `parseSnapshot`) and `saveSession(s: Snapshot): void`, so they can be tested without a browser.
- In `App.svelte`, save from an `$effect`. Call `snapshot()` synchronously in the effect body so it tracks every
  field, start the timer there, and return a cleanup that clears it. Reading the state only inside the timer
  callback would track nothing.
- Read the session before the `$state` declarations, so the first render is already the restored view.
- Set `tab` from the restored `content.kind`.
- The neck selection, layers, loop and up/down toggles stay session-only; they are not in the snapshot.

## Acceptance criteria
- [ ] AC1 (brief §3): after a refresh the last active view is back: the tab, its content, the tuning and the
      window or display setting.
- [ ] AC2 (brief §3): corrupt session data falls back to the defaults, both for text that is not JSON and for
      JSON that `parseSnapshot` rejects, with no uncaught page error.
- [ ] AC3 (brief §3): when `localStorage` is missing or throws, reading gives `null`, writing does nothing, and neither throws.
- [ ] AC4 (brief §3): the session is stored only under `guitar-map/session`; the `guitar-map/v1` value keeps its
      shape and `version: 1`.
- [ ] AC5 (brief §3): `src/App.test.ts` passes unchanged.
- [ ] AC6: a progression is restored with its key, chords, current step and pins.
- [ ] AC7: the existing e2e test "a favorite survives a refresh and restores its view" still proves the favorite load (see Test plan).
- [ ] AC8: `docs/USER_GUIDE.md` says a refresh brings back the view you were on, and that the other tabs start
      fresh. `CONTEXT.md` mentions the session key in the `store.svelte.ts` row of the module map and in the
      `localStorage` bullet of the tech stack.

## Test plan
- AC1, AC6: Playwright, `e2e/app.spec.ts`. Change the view (for example tab, root, tuning, window width), poll
  `localStorage.getItem('guitar-map/session')` until it holds the change, reload, and check the view. Do the
  same briefly for a progression at a step other than 0. Never wait by time.
- AC2: Playwright. The `app` fixture has already opened the page, and its own debounced write could overwrite
  planted data. So plant it with `app.addInitScript(...)`, which runs before the app on the next load, then
  reload and expect the default view (heading "C Major (Ionian)", "frets 5–9"). The fixture already fails on
  uncaught page errors. One browser case is enough; cover the other in Vitest.
- AC2, AC3, AC4: Vitest, `src/lib/store.test.ts`, with `vi.stubGlobal('localStorage', …)` for a working fake, a
  throwing one and a missing one. Restore globals after each test.
- AC5: `npm test`.
- AC7: this existing e2e test becomes vacuous once the session is restored, because the view is right before
  the favorite is clicked. After the reload, change the view first (another chord root and another tuning),
  assert it changed, then load the favorite. Keep the final assertions and name the change in Notes.
- AC8: read the diff.

## Files likely touched
- `src/App.svelte`
- `src/lib/store.svelte.ts`, `src/lib/store.test.ts`
- `e2e/app.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`

## Out of scope
- Restoring inactive tabs, or saving the neck selection, layers or playback state.
- Reading a view from the URL (Phase 2).
- Flushing on `pagehide`, or syncing between browser tabs.
- Changing what a favorite stores, or `Store`.
- Changing the validation rules of `parseSnapshot`. If a view the app itself creates is rejected, record it in Notes and raise it.

## Notes
