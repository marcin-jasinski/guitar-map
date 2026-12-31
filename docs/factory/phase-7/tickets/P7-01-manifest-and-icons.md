---
id: P7-01
title: Add the web app manifest and icons
status: done
plan_tasks: [7.1]
decisions: []
spec: []
worker: implementer
depends_on: []
size: S
issue:
commit: 39efd38
fix_rounds: 0
---
## Goal
The app has a web app manifest, a set of icons in its own colours, and theme colours, all linked from `index.html`. Browsers then have the name, icons and display mode they need to install it.

## Context
Brief: `wayfinder/tickets/044-offline-pwa.md` ("What to build", first bullet).
- `index.html` has no manifest link, icon link or theme colour. `public/` holds only `samples/`; Vite copies all of `public/` to `dist/`.
- `vite.config.ts` sets no `base`, so it is `/`.
- `src/app.css` holds the colours: light `--bg: #edeae3`, dark `--bg: #16130f`, neck `--wood-1: #3a2417`, `--wood-2: #4a2f1d`, `--wire: #b9b4a7`, `--string: #d8d2c4`, dots `--c-root: #e5484d`, `--c-triad: #30a46c`, `--c-fifth: #4c8dff`.
- `playwright.config.ts` builds the app and serves `dist/` with `vite preview`, so a test under `e2e/` can read a fresh `dist/` from disk.
- The next ticket, P7-02, precaches every file of `dist/`, these included.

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
No decision record applies. From the brief and the scope:
- `public/manifest.webmanifest`: `name` "Guitar Map", `display` "standalone", `start_url` and `scope` both `./`, `theme_color` and `background_color` both `#edeae3`, and `icons`. No other optional field unless a browser needs it to install.
- Paths inside the manifest are relative to the manifest: `icons/icon-192.png`, with no leading slash.
- Icon files, committed under `public/icons/`: `icon.svg` (the source), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180 × 180). In the manifest list the 192 and the 512, and the maskable one with `"purpose": "maskable"`, each with `sizes` and `type`.
- Design: a simple neck with three dots, in the app's colours above.
- The maskable icon fills the whole square with its background and keeps the neck inside the central circle whose diameter is 80 % of the side. The apple-touch icon has no transparent pixel.
- Render the PNGs once from the SVG with Playwright's Chromium, using a throwaway script outside the repository. Do not commit the script or add a dependency. Write in Notes how it was done, since the Resolution of TICKET-044 (P7-03) repeats it.
- `index.html`: a link to the manifest, the SVG as `rel="icon"` with `type="image/svg+xml"`, the apple-touch icon as `rel="apple-touch-icon"`, and two `<meta name="theme-color">` tags: `#edeae3` with `media="(prefers-color-scheme: light)"`, `#16130f` with `media="(prefers-color-scheme: dark)"`.
- Write the links in `index.html` as root links, such as `href="/manifest.webmanifest"`. Vite rewrites them for the bases `/sub/` and `./` (probed by the planner).

## Acceptance criteria
- [x] AC1 (TICKET-044): the manifest and every icon it names exist in `dist/`, and each PNG has the pixel size the manifest states.
- [x] AC2: the manifest has the name "Guitar Map", `display: standalone`, `start_url` and `scope` `./`, both colours `#edeae3`, and PNG icons of 192, 512 and maskable 512, with no path starting with `/`.
- [x] AC3: every file that `dist/index.html` links as manifest, icon or apple-touch-icon exists in `dist/`; the apple-touch icon is 180 × 180.
- [x] AC4: both theme colours are in `index.html`, one for each colour scheme.
- [x] AC5: the maskable icon is full-bleed with the neck inside the central 80 % circle, and the apple-touch icon is opaque.
- [x] AC6: with `--base /sub/` the links in the built `index.html` start with `/sub/`, and with `--base ./` they are relative.
- [x] AC7: existing tests pass unmodified, and so does the whole gate.

## Test plan
- AC1–AC4: one new spec, `e2e/build.spec.ts`, that reads `dist/` with `node:fs` and opens no page. Import `test` and `expect` from `./fixtures` and do not ask for the `app` or `page` fixture, so no browser starts. It only reads, so it is safe in parallel. The width and height of a PNG are the big-endian 32-bit numbers at bytes 16 and 20. No image library.
- AC5: look at the rendered PNGs; say so in Notes.
- AC6: by hand, once per base: `npx vite build --base /sub/ --outDir <a temporary folder> --emptyOutDir`, then read its `index.html`. Do not leave the output in the repository. Record the result in Notes.

## Files likely touched
- `public/manifest.webmanifest` (new), `public/icons/icon.svg` and four PNGs (new)
- `index.html`
- `e2e/build.spec.ts` (new)

## Out of scope
- The service worker and its registration (P7-02). The user guide, `CONTEXT.md`, `README.md` and `docs/plan.md` (P7-03).
- A custom install prompt, screenshots, shortcuts, a `favicon.ico`, a build step or script that renders icons.

## Notes
**Manual check, for `REPORT.md`** (not an acceptance criterion): install the app on a phone and look at the icon.

**How the PNGs were rendered.** Once, from `public/icons/icon.svg`, by a throwaway script outside the repository: Playwright's Chromium shows the SVG in a page of the icon's size and takes a screenshot with `omitBackground: true`. `icon-192.png` and `icon-512.png` are the SVG as it is, with transparent rounded corners. `icon-maskable-512.png` and `apple-touch-icon.png` (180 × 180) are the same SVG without the background's `rx="96"`, so the background fills the square.

**AC5.** Looked at all four PNGs. A pixel check in the same script found no transparent pixel in the maskable or the apple-touch icon, and only `#edeae3` outside the central 80 % circle.

**AC6.** Built once per base into a temporary folder. `--base /sub/`: `/sub/manifest.webmanifest`, `/sub/icons/icon.svg`, `/sub/icons/apple-touch-icon.png`. `--base ./`: `./manifest.webmanifest`, `./icons/icon.svg`, `./icons/apple-touch-icon.png`. In Git Bash the first needs `MSYS_NO_PATHCONV=1`, or the shell rewrites `/sub/` to a Windows path.

Decided: one drawing for every icon, with the neck already inside the safe circle, because then one SVG is the source of all four PNGs.

**AC → test mapping (tester, round 1).**
- AC1: `e2e/build.spec.ts` "the manifest names the app and icons that exist in their stated size".
- AC2: the same test (name, display, start_url, scope, colours, icon list, no leading `/`).
- AC3: `e2e/build.spec.ts` "the page links the manifest, its icons and a theme colour for each colour scheme".
- AC4: the same test (both theme colours, read from the built `index.html`).
- AC5: manual, per the test plan; tester's pixel check: maskable and apple-touch have no transparent pixel, content stays within radius 0.385 of the side (limit 0.4).
- AC6: manual, per the test plan; tester rebuilt with `--base /sub/` and `./`, links as required.
- AC7: full gate passed (svelte-check, tsc, 1147 unit, 78 browser); no existing test changed.
