---
id: P2-04
title: Export the neck as a standalone SVG and a 2x PNG
status: done
plan_tasks: [2.3]
decisions: [D03]
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: 83cbb53
fix_rounds: 0
---
## Goal
SVG and PNG buttons above the neck, on all four tabs, download the whole neck as drawn, with a title above it on a solid
background. The files look right outside the app, because they do not depend on its stylesheet.

## Context
- `src/lib/Fretboard.svelte` draws the neck for all tabs. Its top bar is `<div class="selbar">`, with two branches (selection
  text plus "Clear selection", or a hint). The `<svg>` has `viewBox="0 0 {width} {height}"`: 1214 wide, and
  22 + 34 × strings + 26 high. There is no room for a title: the wood starts 14 units from the top.
- Colours are `var(--…)` in *presentation attributes* (`fill="var(--accent)"`, gradient stops, the arrow marker) as well as
  in the component's CSS. The variables are in `src/app.css`, with dark values under `prefers-color-scheme: dark`.
- Not to be exported: `.marquee` (selection frame), the `.fretzone` rects (hover zones) and `tabindex`. The fret numbers sit in
  the same `<g>` as the `.fretzone` rects, so remove only the rects.
- `src/App.svelte` renders `<Fretboard>` under `<h2>{describeContent(content)}</h2>`. `src/lib/Progression.svelte` renders its
  own; its `<h2>` reads `parent: C Ionian` or "Add a chord to begin". Both have a `snapshot()` function.
- `src/lib/store.svelte.ts` has `describeContent` and `favoriteName(snapshot)`; `src/lib/theory.ts` has `autoLabel(tuning)`.
- `src/lib/Fretboard.test.ts` renders `Fretboard` in Node with a fixed list of props.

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
- Decision: put the current chord in front of the parent scale in the export title: `D7 (V7/V) — parent: C Ionian — Standard`.
  Do not change the heading on screen. With an empty progression the title is `describeContent(content)` plus tuning, e.g.
  `C major — Standard`. (The printed heading, the other half of D03, is P2-05.)
- Implementation notes, for `src/lib/Progression.svelte`, passed to `<Fretboard>` as `exportTitle`:
  - tuning part: `tuning.name || autoLabel(tuning)`, as in `favoriteName`
  - with `advice && current`: `${chordSymbolOf(prog.key, current)} (${numeralOf(prog.key, current)}) — parent: ${advice.name} — ${tuningPart}`
  - otherwise: `${describeContent(content)} — ${tuningPart}`. Guard `current`: `chordSymbolOf` fails on `undefined`.
  - Use `advice.name` unchanged; it is `C Ionian`, not `C Major (Ionian)`.

**The brief decides**
- `Fretboard` gets `exportTitle` (heading plus tuning) and `exportName` (file name). On the other tabs the title is
  `describeContent(content)` plus the same tuning part.
- New `src/lib/export.ts`:
  - `fileSlug(name)`, pure: lower case, `♯`→`sharp`, `♭`→`flat`, `𝄪`→`double-sharp`, `𝄫`→`double-flat`, all else
    non-alphanumeric to a single `-`, trimmed, at most 80 characters, `guitar-map` if empty. Feed it `favoriteName()`.
  - `standaloneSvg(svg, title)`: clones the live element and copies computed styles inline (`fill`, `stroke`,
    `stroke-width`, `stroke-dasharray`, `opacity`, `stop-color`, `font-family`, `font-size`, `font-weight`, `text-anchor`,
    `paint-order`). Sets `xmlns`, `width` and `height`. Removes the selection marquee, the hover zones and focus attributes.
  - The image has a solid `--panel` background and the title above the neck.
- PNG: draw the SVG to a canvas at 2× the viewBox size. The whole neck is exported, even when it is scrolled out of view.
  Selection, voicing and layers are exported as drawn.

**Q04 (answered by the brief):** `standaloneSvg` extends the viewBox upwards for the title. `width` and `height` match the
extended viewBox, the background covers all of it, and the PNG is exactly 2× that size.

Implementation notes:
- Give both new props defaults, so `Fretboard.test.ts` needs no change. The parent passes `fileSlug(favoriteName(snapshot()))`
  as `exportName`; `Fretboard` adds the extension.
- Walk the live tree and the clone in parallel *before* removing any node, or the pairs shift. On each clone set the listed
  properties in `style` and remove the presentation attributes of the same names; otherwise `var(` stays in the file.
  Then remove `class` and `tabindex`. A static image has no buttons: change `role="button"` to `role="img"` and keep the `aria-label`.
- `getComputedStyle(svg).getPropertyValue('--panel')` gives the background colour; use `--ink` for the title.
- Set the title with `textContent`, never as markup: a tuning name can come from a shared link. Strip control characters
  that XML forbids, or the file will not parse.
- The title must fit the width: shrink the font for a long one, and below a readable size cut the text with `…`.
- `fileSlug`: letters and digits means `a–z 0–9`. Trim `-` again after cutting to 80.
- PNG: load the SVG text through a Blob URL into an `Image`, draw it, then `toBlob`. Revoke URLs after use. If a step fails,
  show a short `role="status"` message; leave no unhandled rejection.
- Export a small `downloadBlob(blob, filename)`; P2-07 reuses it for the backup file.
- No DOM access at module top level: `Fretboard` is also rendered in Node.

## Acceptance criteria
- [x] AC1 (TICKET-035): `fileSlug` tests cover accidentals, punctuation, length and the empty case.
- [x] AC2 (TICKET-035): the exported SVG contains no `var(` and no `class`-dependent styling (no `class` attribute), in light and dark theme.
- [x] AC3 (TICKET-035, Q04): the PNG is exactly 2× the exported SVG's viewBox and includes the title.
- [x] AC4 (TICKET-035): the exported SVG parses as XML, has `width` and `height` equal to its viewBox size, a `--panel`
      background over all of it, and no marquee, hover zones or `tabindex`. The fret numbers 0–24 are still there.
- [x] AC5 (TICKET-035): SVG and PNG buttons are in the neck's top bar on all four tabs, with or without a selection. The file name is
      the slug of `favoriteName()`, e.g. `c-major-ionian-standard-frets-5-9.svg`.
- [x] AC6 (TICKET-035): in a window too narrow for the neck, the whole neck is still exported. With a selection, only its notes are in the file.
- [x] AC7 (D03): on the V7/V step of the default progression the SVG title is `D7 (V7/V) — parent: C Ionian — Standard`, and
      it changes after stepping. An empty progression exports with the title `C major — Standard`. The heading on screen is unchanged.
- [x] AC8: a title longer than the image is shrunk or cut and does not run past the edges.
- [x] AC9: `docs/USER_GUIDE.md` describes the two buttons. `CONTEXT.md` (module map) and `README.md` (file table) name
      `src/lib/export.ts`. Task 2.3 is ticked in `docs/plan.md`.

## Test plan
- AC1: Vitest, `src/lib/export.test.ts` (new). Include a name whose 80th character is a `-`, and a name of only punctuation.
- AC2–AC7: Playwright, `e2e/export.spec.ts` (new), with `page.waitForEvent('download')` around the click. Few tests, several checks each.
  - AC2, AC4: read the downloaded text and parse it with `DOMParser` in the page. Use `page.emulateMedia({ colorScheme: 'dark' })` for one run.
  - AC3: width and height are bytes 16–23 of the PNG (two big-endian 32-bit numbers). For the title, draw the PNG to a canvas in the
    page and check that the band above the neck has pixels that differ from the background.
  - AC6: a narrow `page.setViewportSize`; the `drag` helper from `e2e/fixtures.ts` for the selection.
  - AC7: default progression, `ArrowDown` once, export, step again, export. For the empty case remove the chords under "Edit progression".
- AC8: Vitest if the fitting is a pure function; otherwise compare the title's `getBBox()` with the viewBox in the browser.
- AC9: read the diff.

## Files likely touched
- `src/lib/export.ts` (new), `src/lib/export.test.ts` (new), `e2e/export.spec.ts` (new)
- `src/lib/Fretboard.svelte`, `src/App.svelte`, `src/lib/Progression.svelte`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`, `docs/plan.md`

## Out of scope
- The Print button, print styles and the printed heading (P2-05).
- Changing how the neck looks on screen, or any heading on screen.
- PDF, several diagrams per page, chord boxes, copying the image to the clipboard, a legend inside the image.
- Closing TICKET-035 (P2-05).

## Notes
- Manual check from the brief, not an AC: by eye, the SVG opened on its own looks like the neck on screen, in light and dark theme.
- For `REPORT.md`: the Progression title adds the current chord to the brief's "heading plus tuning" (D03).
- Decided: the title is one line in `--font-ui`, 20 units high and shrunk to 12 before it is cut with `…`, in a 36-unit band, because that lines up with the wood and keeps the neck's scale.
- Decided: `xmlns` is written by `XMLSerializer` from the element's namespace, not set by hand, because it is already there.
- Decided: the failure message is "The image could not be saved.", under the top bar, and the next export clears it.
- No existing test changed.
- Seen, not changed (on screen today, so also in the file): in dark theme a faded open-string note has a dark label on the dark panel and is nearly unreadable.

AC → test mapping (tester, round 1; e2e = `e2e/export.spec.ts`)
- AC1: `src/lib/export.test.ts`, `describe('fileSlug')`.
- AC2: e2e "the SVG stands on its own, in light and dark theme" (no `var(`/`class=`; added: every element drawn without the stylesheet matches the screen).
- AC3: e2e "the PNG is twice the size of the SVG and shows the title".
- AC4: e2e "the SVG stands on its own…" (XML, size, `--panel` background, fret numbers; marquee and hover zones by the added element-by-element comparison).
- AC5: e2e "every tab exports the whole neck…" (added: buttons in the top bar and the file name on each of the four tabs).
- AC6: e2e "every tab exports the whole neck, and a selection only its notes" (added: the neck really is scrolled; selection frame not in the file).
- AC7: e2e "a progression is titled with its current chord".
- AC8: `src/lib/export.test.ts` `describe('fitTitle')`; e2e "a long tuning name from a link is cut to fit, and stays text".
- AC9: read the diff (USER_GUIDE, CONTEXT.md, README.md, plan.md task 2.3 ticked).
