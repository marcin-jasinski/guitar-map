# Phase 7 — draft work items

| Id | Intent | Tasks | Size | Depends on |
|---|---|---|---|---|
| W01 | `manifest.webmanifest`, the SVG icon with its four PNGs, and the links and theme colours in `index.html`; a test that the manifest and every icon it names exist in `dist/` with the stated sizes | 7.1 | S | — |
| W02 | The build plugin and the worker: pure list, cache name and filled template with Vitest tests; `sw.js` with precache, fetch strategy and cache cleanup; a test that its list equals the files in `dist/` and that it has no `skipWaiting` | 7.2 | M | W01 (Q01, Q02) |
| W03 | Registration in `main.ts`; `serviceWorkers: 'block'` for the other browser tests; browser tests for offline load and sound, and for the dev server; user guide, `CONTEXT.md`, `README.md`; close TICKET-044 | 7.2 | M | W02 (Q01) |

Run them in sequence. W01 comes first so that the precache test in W02 covers the icons.
The tests on `dist/` read the files from disk and live in one spec under `e2e/`, because `npm run test:e2e` builds the app first.
If Q02 chooses a time limit, its browser test belongs to W03, where the worker is first registered.
