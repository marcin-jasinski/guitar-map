# Phase 7 — scope

## Goal
After one online visit the app is installable and plays with no network.

## In scope
- 7.1: web app manifest, icons (SVG source, PNG 192, 512, maskable 512, apple-touch 180), links in `index.html`
- 7.2: build plugin that emits `sw.js`, the service worker itself, its registration in production, browser tests
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`; closing TICKET-044 with a Resolution

## Out of scope
- Push notifications, background sync, a custom install prompt (TICKET-044)
- Any "new version" or "ready offline" message: the brief asks for none
- Recovery when the `tone` chunk or samples fail to load (known limit in TICKET-043; see Q01 for the one case that matters here)

## Existing state
- Nothing of this phase exists: no manifest, no icon, no favicon link, no service worker.
- `vite.config.ts`: only the Svelte plugin; Vitest runs `src/**/*.test.ts` only. No `base` is set, so it is `/`.
- `index.html`: no manifest, icon or theme colour. `src/main.ts`: mounts the app, then starts Vercel Analytics.
- `src/lib/audio.svelte.ts` already builds sample URLs from `import.meta.env.BASE_URL` and imports `tone` on the first gesture.
- `public/` holds only `samples/` (2.5 MB: 14 MP3 files and two `LICENSE.md`).
- `playwright.config.ts` builds the app and serves `dist/` with `vite preview` on port 4180.
- `tsconfig.app.json` checks `src/` without Node types; `tsconfig.node.json` lists `vite.config.ts`, `playwright.config.ts` and `e2e/`.

No conflict between plan, brief and code.

## Traps (probed by the planner on 2026-12-31 with a throwaway build and Chromium)
Build
- In a normal `generateBundle`, `index.html` is **not** in the bundle yet. With `enforce: 'post'` and
  `generateBundle: { order: 'post' }` it is. Files of `public/` are never in the bundle: list them from `config.publicDir`.
- The `tone` chunk is called `assets/esm-<hash>.js`, not `tone`. Test that the list equals the files in `dist/` without `sw.js`;
  that covers the chunk, the samples and the icons.
- Root links such as `href="/manifest.webmanifest"` are rewritten by Vite for the bases `/sub/` and `./`, for the manifest and icons too.
- URLs in the precache list relative to `sw.js` (`assets/...`) work under any base. Paths inside the manifest are relative to the
  manifest. Register `import.meta.env.BASE_URL + 'sw.js'`.
- On Windows, paths read from disk need `/`. Names must be URL-encoded.
Service worker
- `vite preview` sends `Vary: Origin`. A plain `caches.match(request)` then **misses** the script and stylesheet, which are
  `crossorigin`, and the offline page stays blank. With `{ ignoreVary: true }` the page loads and plays.
- `vite preview` answers a missing path with `index.html` and status 200. A wrong precache entry is not noticed there, so
  compare the list with the files on disk. On Vercel one 404 makes the whole install fail.
- `index.html`, the samples and the icons have no hash in their names. Precache past the HTTP cache (`cache: 'reload'`), or a new
  cache could be filled with old files.
- Do not write network answers to the cache: an `index.html` newer than the cached assets would break the next offline start.
  A cache miss goes to the network and is not stored.
- Delete only caches with the app's own prefix; other apps may share the origin.
- `@vercel/analytics` can also be served from a configured path outside `/_vercel/`. Not storing misses keeps that working too.
- No comment in the emitted `sw.js` may contain the word `skipWaiting`: a criterion checks for it.
Browser tests
- Once a worker controls a page, `page.route` no longer sees what the worker answers. Tests in `e2e/playback.spec.ts` count and delay sample
  requests. Set `serviceWorkers: 'block'` in `playwright.config.ts` and `'allow'` in the offline spec only. This also spares each
  test a 2.5 MB precache.
- `context.setOffline(true)` works with the worker. Wait for `navigator.serviceWorker.ready` before going offline.
- The `/_vercel/` route of `e2e/fixtures.ts` still works under a worker that leaves those requests alone.
- Dev server test: count calls of `navigator.serviceWorker.register` with an init script; an empty `getRegistrations()` could just be too early.
  Start Vite from the test on its own port, with its own `cacheDir`.

## Smallest options taken (local, cheap to change)
- The brief wants a small plugin in `vite.config.ts` and a test of its pure part. Keep the pure functions (list, cache name, filled template) in a
  module of their own with a Vitest test beside it, and only the plugin hook in the config. If the module needs Node types it
  cannot be under `src/`; then widen Vitest's `include` and `tsconfig.node.json`.
- The cache name is the app's prefix plus a hash over file names, contents and the worker template. `sw.js` does not list itself.
- Manifest: `theme_color` and `background_color` are both the light `--bg`, `#edeae3`. Two `<meta name="theme-color">` tags, one per colour
  scheme, use the light and dark `--bg` (`#16130f`).
- `start_url` and `scope` are `./`; no other optional field unless a browser needs it to install.
- PNGs are rendered once from the SVG with the Chromium of Playwright; no new dependency. The way it was done is noted in the Resolution.
- The maskable icon fills the square and keeps the neck within the central 80 % circle. The apple-touch icon is opaque.
- The user guide gets a short section on installing and offline use, including that a new version arrives after all tabs are closed.

## Constraints that apply
| Rule | Source |
|---|---|
| The brief is settled; do not reopen it | `.claude/factory.md`, TICKET-044 |
| No new dependency for the worker, no runtime dependency, no backend | `.claude/factory.md`, TICKET-044 |
| No `skipWaiting`; old caches are deleted on `activate` | TICKET-044 |
| Navigation network-first, other same-origin GETs cache-first, the rest and `/_vercel/` untouched | TICKET-044 |
| Register in production only, after `load`; failures are silent | TICKET-044 |
| Nothing assumes the domain root | TICKET-044 |
| `Store.version` stays 1; saved data keeps loading | `.claude/factory.md` |
| Pure logic in Vitest without a DOM; browser behaviour in Playwright with `e2e/fixtures.ts`; wait on conditions, no retries, small suite | `.claude/factory.md` |
| Existing tests change only for deliberate behaviour, each one named | TICKET-044 |
| Vocabulary of `CONTEXT.md`; UI, code and docs in English | `.claude/factory.md` |

There are no ADRs. No existing test needs to change; `playwright.config.ts` gets one setting.

## Definition of done
- All acceptance criteria of TICKET-044 are met, and the brief is closed with a Resolution
- `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour (also `README.md`)
- With the production build, after one visit, the page loads and plays notes with the network off
- The dev server registers no service worker
- All quality gates pass: `npm run check && npm test && npm run test:e2e`

The brief has no manual checks. Worth naming in `REPORT.md` for a human: install the app on a phone and look at the icon.

## Scenarios and checks
None configured (`simulation` off, `quality_checks` empty). The browser tests above take their place.
