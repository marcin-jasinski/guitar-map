---
id: TICKET-044
title: Install the app and use it offline
label: wayfinder:task
status: open
assignee: null
blocked_by: []
map: null
---

Rehearsal rooms have poor signal. After one online visit the app, with sound, must work offline and
be installable.

## What to build

- `public/manifest.webmanifest`: name "Guitar Map", `display: standalone`, relative `start_url` and
  `scope`, theme and background colours from `app.css`. Icons: an SVG source plus PNG 192, 512, a
  maskable 512 and an apple-touch-icon 180, committed to the repo. Design: a simple neck with three
  dots, using the app's colours. Link everything from `index.html`.
- A service worker with **no new dependency**: a small plugin in `vite.config.ts` that at
  `generateBundle` emits `sw.js` from a template, with a precache list of every emitted file,
  `index.html` and everything under `public/` (including the lazy `tone` chunk and the samples), and
  a cache name derived from a hash of the contents.
- Strategy: page navigation is network-first, falling back to cached `index.html`; other
  same-origin GETs are cache-first; everything else, such as Vercel Analytics, is left alone.
  Do not cache `/_vercel/` paths.
- Register it in `main.ts`, in production only, after `load`, so it does not slow the first view.
  Missing support or a failed registration is silent.
- Updates: do **not** call `skipWaiting`. An open page may still need its old `tone` chunk; the new
  version takes over once all tabs are closed. Delete old caches on `activate`.
- Respect Vite's `base`; `index.html` and `sw.js` must not assume the domain root.

## Out of scope

Push notifications, background sync, a custom install prompt.

## Acceptance criteria

- [ ] A test of the plugin's pure part: the list has every bundle file and sample, and the cache name
      changes when any content changes
- [ ] After `npm run build`, `dist/sw.js` lists the `tone` chunk and all samples, and every listed
      file exists in `dist/`
- [ ] `sw.js` contains no `skipWaiting`
- [ ] The manifest and every icon it names exist in `dist/`

## Manual checks (real browser)

- [ ] No service worker is registered by `npm run dev`
- [ ] With `npm run preview`, after one visit, the page loads and plays notes with the network off

## Working rules (unattended run)

- The decisions above are settled by the project owner: treat them as already answered, do not
  reopen them. A local choice the ticket leaves open: take the smallest option and note it. A
  load-bearing one: use the factory's decision protocol, not a guess.
- Stay inside this ticket's scope. No new runtime dependency, no backend, UI copy in English.
- Old data must keep loading: `Store.version` stays `1`, new stored fields are optional.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and
  name each one in the notes; an unexplained test change counts as weakening.
- Put logic in pure functions with Vitest tests beside the module (`src/lib/*.test.ts`);
  components are tested through `svelte/server` `render`. The test environment is Node, without a
  DOM, and the repo has no browser test tool: do not add one here.
- "Manual checks", where present, are for a human. Implement the behaviour, but do not tick them and
  do not fail or park the work because they have no automated test.

## Done when

- [ ] Every acceptance criterion above is met and proven by a test or a command
- [ ] `npm test`, `npm run check` and `npm run build` all pass
- [ ] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [ ] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`
