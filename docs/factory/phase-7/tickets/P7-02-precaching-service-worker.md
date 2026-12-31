---
id: P7-02
title: Precache the app with a service worker, so it loads and plays offline
status: done
plan_tasks: [7.2]
decisions: [D01]
spec: []
worker: implementer
depends_on: [P7-01]
size: L
issue:
commit: 0518a08
fix_rounds: 0
---
## Goal
The production build emits `sw.js`, which stores every file of the app at the first visit. After that visit the app loads and plays with the network off, in the tab that is already open too. The dev server registers no service worker.

## Context
Brief: `wayfinder/tickets/044-offline-pwa.md`.
- `vite.config.ts` has only the Svelte plugin and `test: { include: ['src/**/*.test.ts'] }`. It imports `defineConfig` from `vitest/config`.
- `src/main.ts` mounts the app, then starts Vercel Analytics. Nothing registers a service worker.
- `src/lib/audio.svelte.ts` imports the `tone` chunk and loads samples on the first gesture, from `import.meta.env.BASE_URL`. It tries once: if that fails offline, the tab stays silent until a reload. **Do not change this file.**
- `public/` holds 14 MP3 files and two `LICENSE.md` under `samples/`, and the manifest and icons of P7-01.
- `playwright.config.ts` builds the app and serves `dist/` with `vite preview` on port 4180. `e2e/build.spec.ts` (P7-01) reads `dist/` from disk without a browser.
- `e2e/fixtures.ts`: the `app` fixture opens `/`, answers `/_vercel/` itself and fails on uncaught page errors. `played(page)` lists the samples started, `dot(page, 'string 1 fret 5')` finds a note dot, `loadAudio(page)` makes the first gesture and waits for the sounds.
- `tsconfig.app.json` checks `src/` without Node types. `tsconfig.node.json` includes `vite.config.ts`, `playwright.config.ts` and `e2e/**/*.ts`.

**Rules that bind this ticket**
- The brief is the project owner's settled decision; do not reopen it. There are no ADRs.
- No new dependency of any kind for this work, no backend. `Store.version` stays `1`; saved data keeps loading.
- Nothing may assume the domain root: Vite's `base` can be `/`, `/sub/` or `./`.
- Pure logic is tested in Vitest beside its module, without a DOM. Browser behaviour is tested in Playwright under `e2e/` with `e2e/fixtures.ts`.
- The browser suite is `fullyParallel` with no retries. New tests share no state, port or written file with other tests, and wait on conditions, never on time (no `waitForTimeout`). Keep them few and short; never drop or shorten an existing test.
- Change an existing test only where this ticket names it. No test in this phase needs to change.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-044` where the reason is there. Code, UI text and docs are in English.
- Gate (Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. The last one builds the app first. If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
**Brief**
- A small plugin in `vite.config.ts` that at `generateBundle` emits `sw.js` from a template, with a precache list of every emitted file, `index.html` and everything under `public/`, and a cache name derived from a hash of the contents.
- Page navigation is network-first, falling back to the cached `index.html`. Other same-origin GETs are cache-first. Everything else is left alone: other origins, other methods, and `/_vercel/` paths.
- Register in `main.ts`, in production only, after `load`. Missing support or a failed registration is silent.
- Do not call `skipWaiting`: an open page may still need its old `tone` chunk. A new version takes over once all tabs are closed. Delete old caches on `activate`.

**D01, the page of the first visit** (`docs/factory/phase-7/decisions/D01-first-visit-without-reload.md`)
On every `activate`, delete the app's old caches and then call `clients.claim()`, so the page of the first visit also works offline without a reload. Do not call `skipWaiting`, and do not reload the page or react to `controllerchange`.
- `self.addEventListener('activate', (e) => e.waitUntil(deleteOldCaches().then(() => self.clients.claim())))`. `deleteOldCaches` (the name is free) removes only caches with the app's own prefix, except the current one: other apps may share the origin.
- The word `skipWaiting` must not appear in `sw.js`, not even in a comment.
- Cache lookups use `{ ignoreVary: true }`. A miss goes to the network and is not stored.
- `src/main.ts` gets the registration only.

**Build part** (local choices from the scope)
- Put the pure functions in `pwa/precache.ts`, with `pwa/precache.test.ts` beside it, and the template in `pwa/sw.js`. They use Node's `crypto`, so they cannot be under `src/`. Add `pwa/**/*.test.ts` to Vitest's `include` and `pwa/**/*.ts` to `tsconfig.node.json`. Only the plugin hook, with its reading of files, stays in `vite.config.ts`.
- Pure functions: the precache list, the cache name, and the filled template. Input: names with contents, from the bundle and from `public/`.
- Plugin: `apply: 'build'`, `enforce: 'post'` and `generateBundle: { order: 'post', handler }`. Without both, `index.html` is not in the bundle yet.
- Files of `public/` are never in the bundle: read them, with subfolders, from the resolved `config.publicDir`. On Windows turn `\` into `/`.
- The list holds URLs relative to `sw.js`, such as `assets/index-abc.js`, without a leading slash, URL-encoded per path segment, sorted. `sw.js` does not list itself.
- The cache name is `guitar-map-` plus a hash over all file names, contents and the template. Separate name and content in the hash, so that two different sets cannot give the same input.
- In the emitted file keep these two on a line of their own, since tests read them: `const CACHE = "guitar-map-…"` and `const FILES = [ … ]` as JSON. If you fill the template with `String.replace`, pass a function, because `$` in a replacement string is special.

**Worker part**
- `install`: `waitUntil` everything in `FILES` is in `CACHE`. Request each with `cache: 'reload'`: `index.html`, samples and icons have no hash in their names, and the HTTP cache could give old ones.
- `fetch`: return without `respondWith` for other methods than GET, other origins, and paths starting with `/_vercel/`.
- Look files up in this version's own cache (`caches.open(CACHE)`), not with the global `caches.match`: a waiting version may have a cache too.
- `ignoreVary` matters: `vite preview` sends `Vary: Origin`, and without it the script and stylesheet miss and the offline page stays blank.
- Navigation in this ticket: `fetch(request)`, and the cached `index.html` when it rejects. Keep it in a function `navigate(request)`: P7-03 adds a time limit and error answers there.
- Never store a network answer. An `index.html` newer than the cached assets would break the next offline start.

**Registration**: `import.meta.env.PROD`, a check for `'serviceWorker' in navigator`, the window's `load` event, then `navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')` with a `catch` that does nothing.

**Browser tests**: `serviceWorkers: 'block'` in `use` of `playwright.config.ts`, and `test.use({ serviceWorkers: 'allow' })` only in `e2e/offline.spec.ts`. Once a worker controls a page, `page.route` no longer sees what the worker answers, and tests in `e2e/playback.spec.ts` count and hold sample requests. It also spares every other test a 2.5 MB precache.

## Acceptance criteria
- [x] AC1 (TICKET-044): a test of the plugin's pure part: the list has every bundle file and sample, and the cache name changes when any content changes. Also: it changes with a file name and with the template, stays the same when the input order changes, and names are encoded.
- [x] AC2 (TICKET-044): after `npm run build`, `dist/sw.js` lists the `tone` chunk and all samples, and every listed file exists in `dist/`. The list equals the files of `dist/` without `sw.js`, so nothing is missing either.
- [x] AC3 (TICKET-044): `sw.js` contains no `skipWaiting`.
- [x] AC4 (TICKET-044, in the browser): no service worker is registered by the dev server.
- [x] AC5 (TICKET-044, in the browser): on the production build, after one visit, the page loads and plays notes with the network off.
- [x] AC6 (D01, in the browser): after the first visit, with no reload, the open tab goes offline before its first gesture; then the sounds load and a note plays.
- [x] AC7: the worker does not answer `/_vercel/`, other origins or methods other than GET; it stores no network answer; on `activate` it deletes only caches with the prefix `guitar-map-` other than its own.
- [x] AC8: with `--base /sub/`, the built app registers `/sub/sw.js`, and `sw.js` has only relative URLs in its list.
- [x] AC9: existing tests pass unmodified, with the single new setting in `playwright.config.ts`, and so does the whole gate.

## Test plan
- AC1: Vitest, `pwa/precache.test.ts`, with small made-up inputs.
- AC2, AC3: extend `e2e/build.spec.ts`; no page is opened. Read `CACHE` and `FILES` from `dist/sw.js`, decode the names, and compare with a recursive listing of `dist/`. Compare with the disk and not over HTTP: `vite preview` answers a missing path with `index.html` and status 200. The `tone` chunk is called `assets/esm-<hash>.js`: assert that a listed script in `assets/` is not the one `index.html` loads, and that all 14 MP3s are listed.
- AC4–AC6: Playwright, new `e2e/offline.spec.ts`, three tests that can run at the same time. Each has its own browser context and so its own worker and cache.
  - **Under control**: a small helper waits until `navigator.serviceWorker.controller` is not null (`page.waitForFunction`). Waiting for `navigator.serviceWorker.ready` alone is not enough: it can resolve before the claim. The controller also means that the precache is complete.
  - **AC6, same tab**: use the `app` fixture; wait for control; `context.setOffline(true)`; first gesture; the loading line goes away; click a dot; `expect.poll` until `played()` is not empty. Make no gesture before going offline.
  - **AC5, a new load**: use the `app` fixture; wait for control; go offline; `reload()`; expect the "Guitar Map" heading; then sound as above.
  - `loadAudio` should work here, as the page still reports responses that a worker gives. If it does not, wait for "Loading guitar sounds…" to be hidden and then for a clicked dot to appear in `played()`.
  - **AC4, dev server**: use the plain `page`, not `app`. Start Vite inside the test with `createServer` from `vite`: `cacheDir` in `testInfo.outputPath(…)`, `server: { port: 4181, strictPort: false }`, `logLevel: 'error'`. Take the address from `server.resolvedUrls`, so a second copy of the test gets the next free port. Close it in `finally`.
    Count calls of `navigator.serviceWorker.register` with an init script that wraps it: an empty `getRegistrations()` could just be too early. In development, analytics loads `https://va.vercel-scripts.com/v1/script.debug.js`: answer that route with an empty script, so the test needs no internet.
    Wait for the `load` event and the heading, then expect a count of 0. The registration runs in a `load` handler, so no further wait is needed. In the same test open the production app (`/`, with `/_vercel/` answered as in the fixture) and `expect.poll` for a count of 1, which proves that the counter works. This spec must allow workers: with `'block'` Playwright replaces `register`.
- D01, once by hand: remove the `clients.claim()` call, build, and see the same-tab test fail. This shows that the HTTP cache is not what makes it pass. Put it back and record the result in Notes.
- AC7: read the diff. AC8: build once by hand into a temporary folder outside the repository (`npx vite build --base /sub/ --outDir <folder> --emptyOutDir`) and read the result. Record it in Notes.

## Files likely touched
- `pwa/precache.ts` (new), `pwa/precache.test.ts` (new), `pwa/sw.js` (new)
- `vite.config.ts`, `tsconfig.node.json`, `src/main.ts`, `playwright.config.ts`
- `e2e/offline.spec.ts` (new), `e2e/build.spec.ts`

## Out of scope
- The 3 s limit and the fallback on error answers, the user guide, `CONTEXT.md`, `README.md`, `docs/plan.md` and closing the brief: all in P7-03.
- Any "new version" or "ready offline" message, an install prompt, push notifications, background sync.
- Retrying failed `tone` or sample loads, or loading them ahead in the page. Changing `e2e/fixtures.ts` for other specs.
- A service worker library, or a worker for the dev server.

## Notes
Known limits: going offline before the install finishes still leaves the first tab without sound. An uncontrolled page (hard reload) that is older than a newly activated worker can be claimed by it; its old `tone` URL then goes to the network, as it would without a worker (D01).

Decided: list entries are encoded with `encodeURI` plus `?` and `#`, not `encodeURIComponent`, because the cache key must be spelled as Vite and the browser spell the request: `%40` for an `@` would never match.
Decided: if `public/` and the bundle hold the same name, the list has it once and the bundle's content counts, because `addAll` rejects duplicates.

By hand, D01: with the `clients.claim()` call removed, both offline tests stop at the wait for control. With that wait also changed to `serviceWorker.ready`, only the same-tab test fails, on the sounds that never load. So the HTTP cache is not what makes it pass. Both changes were put back.
By hand, more mutations: without `ignoreVary` both offline tests fail; without the `PROD` check the dev server test fails. Put back.
By hand, AC8: `--base /sub/` gives `register('/sub/sw.js')`, `--base ./` gives `register('./sw.js')`; in both, no entry of `FILES` starts with `/` or has a scheme.

Tester, round 1 (AC to test):
- AC1: `pwa/precache.test.ts` (all six tests).
- AC2: `e2e/build.spec.ts` "the service worker stores every file of the build".
- AC3: the same test, its last assertion.
- AC4: `e2e/offline.spec.ts` "the production app registers a service worker, the dev server none".
- AC5: `e2e/offline.spec.ts` "after one visit the app loads and plays offline".
- AC6: `e2e/offline.spec.ts` "the tab of the first visit plays offline, without a reload".
- AC7: `pwa/sw.test.ts` (added by the tester: the worker run against fake `caches` and `fetch`; each rule was broken once and a test failed).
- AC8: by hand (rebuilt by the tester: `/sub/sw.js` registered, no absolute entry in `FILES`); relative entries also follow from the list comparison in `e2e/build.spec.ts`.
- AC9: the whole gate (svelte-check, tsc, 1159 unit tests, 82 browser tests); the diff of existing tests only adds.
