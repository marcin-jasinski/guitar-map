# Phase 2 — Share, export and back up: scope

## Goal
A view can be sent as a link, saved as an image or printed, and favorites can be moved between devices.

## In scope
- 2.1–2.2 Share link (`wayfinder/tickets/034-share-link.md`)
- 2.3–2.4 SVG/PNG export and print (`wayfinder/tickets/035-export-diagram.md`)
- 2.5–2.6 Backup file: Export and Import (`wayfinder/tickets/045-backup-favorites.md`)

## Out of scope
- 034: short links, social preview images, sharing the whole favorites list
- 035: PDF generation, several diagrams per page, vertical chord boxes
- 045: cloud sync, accounts, automatic backups, other apps' formats; settings and session in the file
- Phase 1's deferred H2 (the false "Nothing complete fits here" hint) is not part of any brief here

## Existing state
Nothing of the three features exists: no `share.ts`, `export.ts` or `backup.ts`, no print styles.
Phase 1 delivered what they need:
- `src/lib/store.svelte.ts`: `Snapshot`, `parseSnapshot` (fresh plain object, known fields only, never
  throws), `loadSession`/`saveSession`, `favoriteName`, `SOFT_CAP`. `parseTuning` is private; 2.5 needs it.
- `src/App.svelte`: the session is read before any state (`const session = loadSession()`); `snapshot()`;
  a session save debounced by 300 ms; `loadFavorite()` stops playback, clears the selection and switches tab.
- `src/lib/Favorites.svelte` is rendered by both `App.svelte` and `Progression.svelte`, so buttons put
  there reach every tab. It receives `snapshot`.
- `src/lib/Fretboard.svelte`: the "top bar" is `.selbar`, also shared by all four tabs.
- `src/main.ts` mounts the app, then calls Vercel `inject()`.
- `backlog.md` B2 already points to TICKET-035 (one acceptance criterion holds today; keep it so).

## Traps found in the code
Share link
- `App.test.ts` renders `App` in Node: no `location`, `history` or `localStorage`. Guard the hash read.
- Read and remove the hash during `App` initialisation, before `inject()` runs, so the shared view
  never reaches the analytics script.
- A link opened over a playing progression, on the Progression tab: `Progression.svelte` stays mounted and
  its `stopProgression()` and `selection` are private to it. `App.loadFavorite` alone is not enough (the
  same trap as TICKET-032 §2). Prove with the `hashchange` e2e test.
- Going from `/` to `/#v1=…` with `page.goto` fires only `hashchange`. The startup test needs a real
  load (a fresh page or context, or `about:blank` in between).
- Measured: a worst-case 32-chord link (8-string pins, altered secondary shells) is about 5 100
  characters, within the 8 000 limit. A tuning name has no length limit, so an absurdly long one could
  pass 16 000 and make an unreadable link: accepted limit.
- "Another browser" in the plan's Done-when: use a second Playwright browser context.

Export and print
- Colours are `var(--…)` in *presentation attributes* as well as in CSS (`fill="var(--accent)"`, gradient
  stops, the arrow marker). Adding inline styles is not enough: the attributes must be replaced or removed,
  or the SVG still contains `var(`. Remove `class` too.
- Fret numbers sit in the same `<g>` as the hover zone; remove only the `.fretzone` rects.
- The `<svg>` has `min-width: 1040px` inside an `overflow-x: auto` box: undo both in print, or the
  neck is cut off on paper.
- Dark colours come from `@media (prefers-color-scheme: dark)` in `app.css`: print must not use them. Test
  print with a dark colour scheme emulated.
- `Fretboard.test.ts` renders `Fretboard` with a fixed prop list in Node.
- The Progression heading holds the "Solo on" button, which must not print.

Backup
- Saved favorites are not validated on load and may hold `undefined` fields or another key order. Compare
  entries in a canonical form, for example both sides through `parseSnapshot`, not by raw JSON.
- Two favorites with the same id break the keyed `{#each}` in `Favorites.svelte`, so ids must also be
  unique within one imported file.
- `collectTuning` never stores a tuning whose strings equal a preset; import should count one as already here.
- Known limit: the store swallows quota errors, so a huge import may not survive a refresh. Existing behaviour.

## Constraints that apply
| Rule | Source |
|---|---|
| Briefs are settled and win over older specs; copy acceptance criteria into tickets; manual checks go to Notes and `REPORT.md` | `.claude/factory.md` |
| No new runtime dependency, no backend | `.claude/factory.md`, briefs |
| `Store.version` stays 1; new stored fields optional; `SCALES`/`CHORDS` keys never renamed | `.claude/factory.md`, briefs |
| Each dot keeps its text and ARIA label; nothing by colour alone | `.claude/factory.md` |
| Pure logic in Vitest beside the module, no DOM; browser behaviour in Playwright with `e2e/fixtures.ts`; no fixed waits, no retries; keep the suite small | `.claude/factory.md` |
| Change an existing test only for a deliberate behaviour change, and name it | briefs, Working rules |
| Use the vocabulary of `CONTEXT.md` (Snapshot, Favorite, Pinned voicing, Board, Dot) | `.claude/factory.md` |
| A chord-slot root may be any `SPELLED_ROOTS` name; pins are checked for form, not fit | `docs/factory/phase-1/decisions/D01-known-chord-roots.md`, TICKET-032 §5 |
| Code, UI and docs in English | `.claude/factory.md` |
| Close each brief with `## Resolution` and `status: closed` (`map: null`: no map pointer) | briefs, `wayfinder/TRACKER.md` |

## Definition of done
- [ ] All acceptance criteria of TICKET-034, TICKET-035, TICKET-045 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour (also `README.md`'s file table)
- [ ] A copied link opens the same view in another browser and leaves favorites unchanged
- [ ] Exported SVG and PNG look like the neck on screen, in light and dark theme (manual)
- [ ] The printed page holds only heading, neck, legend and notes
- [ ] All quality gates pass: `npm run check && npm test && npm run test:e2e`

## Scenarios and checks
None configured (`simulation.enabled: false`, `quality_checks: []`, no spec). Browser proof lives in `e2e/`.
Manual check (TICKET-035): the SVG opened on its own looks like the neck on screen, in light and dark theme.
