---
id: P2-05
title: Print the neck on a clean landscape page, and close TICKET-035
status: done
plan_tasks: [2.4]
decisions: [D03]
spec: []
worker: implementer
depends_on: [P2-03, P2-04]
size: M
issue:
commit: 9885988
fix_rounds: 0
---
## Goal
A Print button above the neck opens the browser's print dialog. The page is landscape, always in light colours, and holds
only the heading, the whole neck, the legend and the progression notes. As the last ticket of the brief, this one also closes TICKET-035.

## Context
- P2-04 added the PNG and SVG buttons to `.selbar` in `src/lib/Fretboard.svelte`, and an `exportTitle` string in
  `src/lib/Progression.svelte`, such as `D7 (V7/V) — parent: C Ionian — Standard`.
- There are no print styles. `src/app.css` sets dark colours in `@media (prefers-color-scheme: dark)`, `color-scheme: light dark`,
  the `--bg` page background, and `min-height: 100vh` on `#app`.
- `src/App.svelte`: page `header`, `.tabs`, `main` (a grid) with `aside` and `section`, `footer`. The section holds `h2`,
  `Fretboard`, `.hint` and `.legend`. P2-03 added the "This link could not be read." message.
- `src/lib/Progression.svelte`: `aside`, and a `section` with `h2.parent` (it contains the "Solo on" button), `Fretboard`,
  `.layers`, `.hint`, `.voicing`, `.swaps` and `.warn` lines. This tab has no legend and does not get one.
- `Fretboard.svelte`: the `<svg>` has `min-width: 1040px` inside `.scroll` (`overflow-x: auto`). Both would cut off the neck on paper.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/035-export-diagram.md` is the project owner's settled decision; it beats the older
  specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-035` where the reason is in the brief.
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
**D03, title on the Progression tab** (`docs/factory/phase-2/decisions/D03-progression-title.md`)
- Decision: on the Progression tab, print the export title as the heading: `D7 (V7/V) — parent: C Ionian — Standard`. Do not
  change the heading on screen. With an empty progression it is e.g. `C major — Standard`.
- Implementation notes: the printed heading shows exactly the `exportTitle` string. Use a print-only element, hidden with
  `display: none` on screen, and hide the on-screen text and the "Solo on" button in `@media print`. This also replaces
  "Add a chord to begin" on paper. Do not put hidden text inside the `<h2>` in `App.svelte`: e2e tests check its exact
  text, and Playwright's `toHaveText` counts hidden text.

**The brief decides:** `window.print()` with an `@media print` stylesheet, landscape, that leaves only heading, neck, legend and
progression notes, always in light colours. Use `print-color-adjust: exact`.

**Q06 (answered by the brief):** the progression notes are the swap sentences (`.swaps`) and the `.warn` lines under the neck. Hide
the layer toggles, the voicing stepper, and the `.hint` on all tabs.

**Local choices already taken (smallest option)**
- The scale, chord and arpeggio tabs print their `<h2>` as it is, without the tuning name. The open-string notes at the nut show the tuning.
- The selection frame (`.marquee`) does not print, as it is not in the exported image. The notes stay limited to the selection.
- The paper is white: no `--bg` tint.

Implementation notes:
- Svelte scopes component styles, so `.selbar` in a component beats `.selbar` in `app.css`. Put the print rules for a component's own
  elements in that component's `<style>`; keep `@page`, colours and `#app` in `app.css`.
- For light colours, limiting the dark block to `@media screen and (prefers-color-scheme: dark)` is enough for the variables. Set
  `color-scheme: light` in print too.
- In print, `main` becomes a plain block without padding, `.scroll` has visible overflow, and the `<svg>` has no `min-width`.
- `print-color-adjust` is inherited, so setting it on `:root` covers the neck and the legend swatches (add the `-webkit-` form).

## Acceptance criteria
- [x] AC1 (TICKET-035): printing shows no sidebar, tabs, buttons or footer. The page header, the neck's top bar, hints and
      messages from the app are hidden too.
- [x] AC2 (TICKET-035): a "Print" button beside PNG and SVG, on all four tabs, calls `window.print()`.
- [x] AC3 (TICKET-035): in print the heading, the neck and the legend are visible, and on the Progression tab also the swap sentences and `.warn` lines.
- [x] AC4 (TICKET-035): print uses the light colours even when the system theme is dark, with `print-color-adjust: exact`, on a landscape page.
- [x] AC5: the whole neck fits the page width; nothing is cut off or scrolls.
- [x] AC6 (D03): in print the Progression heading is exactly the export title and "Solo on" is hidden. On screen the heading is
      unchanged and the print-only text is hidden.
- [x] AC7 (TICKET-035): the B2 entry in `wayfinder/backlog.md` still points to TICKET-035.
- [x] AC8: `docs/USER_GUIDE.md` describes Print and what appears on paper. `CONTEXT.md` mentions print where it describes the export or `Fretboard.svelte`.
- [x] AC9 (brief, "Done when"): `wayfinder/tickets/035-export-diagram.md` has its proven boxes ticked (the manual check stays unticked),
      ends with `## Resolution` (what changed, decisions taken, manual checks still open) and has `status: closed`. Task 2.4 is ticked in `docs/plan.md`.
- [x] AC10 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Playwright, `e2e/export.spec.ts`, two tests at most: a sidebar tab and the Progression tab.
  - AC2: replace `window.print` with a counter before the click.
  - AC1, AC3, AC6: `page.emulateMedia({ media: 'print', colorScheme: 'dark' })`, then check visibility. Count `button:visible`,
    not `getByRole('button')`: the note dots are SVG groups with that role and must print. For AC3 use a progression step
    that has swap sentences; the V7/V step of the default progression should have one.
  - AC4: in the same state, the heading's computed colour is the light `--ink`, `rgb(38, 34, 28)`.
  - AC5: set the viewport to 1000 px wide (about A4 landscape inside its margins, and less than the old 1040 px minimum); the
    `<svg>` box lies inside it and `.scroll` does not overflow.
- AC4 (landscape, `print-color-adjust`), AC7, AC8, AC9: read the diff. AC10: run the gate.

## Files likely touched
- `src/app.css`, `src/App.svelte`, `src/lib/Fretboard.svelte`, `src/lib/Progression.svelte`
- `e2e/export.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `docs/plan.md`, `wayfinder/tickets/035-export-diagram.md`

## Out of scope
- PDF generation, several diagrams per page, page headers or footers, a legend on the Progression tab.
- Changing the on-screen layout, colours or headings, or the SVG and PNG output.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.
- A map pointer for the brief (`map: null`), and other briefs. `wayfinder/backlog.md` needs no edit.

## Notes
For the Resolution, check against the code and the Notes of P2-04, and include:
- Decisions: D03 (current chord in the Progression title and printed heading); the PNG is 2× the exported SVG with its title band;
  what prints below the neck (Q06); the three local choices above.
- Manual check still open, also for `REPORT.md`: by eye, the SVG opened on its own looks like the neck on screen, in light and dark theme.
- Decided: the button group's ARIA label is now "Download or print the neck", because Print is not a download.
- Decided: the printed Progression heading is a second `<h2 class="printed">`, because hidden text inside the on-screen one would break the existing `toHaveText` check.
- Checked once by hand with Chromium's PDF output, dark theme, scale and Progression tabs: one landscape page each, light colours, whole neck.
- No existing test changed.

Test mapping (tester, round 1; SIDEBAR = e2e/export.spec.ts "a sidebar tab prints only its heading, neck and legend, in light colours", PROG = e2e/export.spec.ts "the Progression tab prints its current chord, swaps and warnings"):
- AC1: SIDEBAR and PROG (shared `toPaper`); SIDEBAR also the unreadable-link and failed-export messages (added).
- AC2: SIDEBAR (chord, arpeggio, scale) and PROG, `window.print` counted.
- AC3: SIDEBAR (heading, neck, legend); PROG (heading, neck, swaps, pin warning).
- AC4: `toPaper` heading colour; SIDEBAR `print-color-adjust`, white body, one landscape PDF page (added).
- AC5: `toPaper` at 1000 px wide (SIDEBAR and PROG).
- AC6: PROG; empty progression heading in the "a progression is titled with its current chord" test of the same file (added print check).
- AC7, AC8, AC9: read in the diff and `wayfinder/backlog.md`. AC10: gate, log `.tmp/P2-05.r1.gate.log`.

### Deferred findings
- correctness/C1 nit 0.6 src/lib/Progression.svelte:388: The printed Progression heading runs off the right edge of the page when the tuning name is one very long unbroken word.
