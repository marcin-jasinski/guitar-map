---
id: TICKET-035
title: Export the neck as PNG or SVG, and print it
label: wayfinder:task
status: open
assignee: null
blocked_by: []
map: null
---

Promoted from [`backlog.md`](../backlog.md) B2.

## What to build

- In `Fretboard.svelte`'s top bar add **PNG**, **SVG** and **Print** buttons. The component gets an
  `exportTitle` prop (heading plus tuning) and an `exportName` prop (file name), so both the
  sidebar tabs and the Progression tab get the feature.
- New `src/lib/export.ts`:
  - `fileSlug(name)`, pure: lower case, `♯`→`sharp`, `♭`→`flat`, `𝄪`→`double-sharp`,
    `𝄫`→`double-flat`, all else non-alphanumeric to single `-`, trimmed, at most 80 characters,
    `guitar-map` if empty. Feed it `favoriteName()`.
  - `standaloneSvg(svg, title)`: clones the live element and copies computed styles inline
    (`fill`, `stroke`, `stroke-width`, `stroke-dasharray`, `opacity`, `stop-color`, `font-family`,
    `font-size`, `font-weight`, `text-anchor`, `paint-order`). This matters: a serialised SVG has
    neither the stylesheet nor the CSS variables. Set `xmlns`, `width` and `height`. Remove the
    selection marquee, the hover zones and focus attributes.
  - The exported image has a solid `--panel` background and the title above the neck.
- PNG: draw the SVG to a canvas at 2× the viewBox size. The whole neck is exported, even when it is
  scrolled out of view. Selection, voicing and layers are exported as drawn.
- Print: `window.print()` with an `@media print` stylesheet, landscape, that leaves only heading,
  neck, legend and progression notes, always in light colours. Use `print-color-adjust: exact`.

## Out of scope

PDF generation, several diagrams per page, chord-box (vertical) diagrams.

## Acceptance criteria

- [ ] `fileSlug` tests cover accidentals, punctuation, length and the empty case
- [ ] The B2 entry in `backlog.md` still points to this ticket

### Proven in the browser (`e2e/`)

- [ ] The exported SVG contains no `var(` and no `class`-dependent styling
- [ ] The PNG is 2× the viewBox size and includes the title
- [ ] Printing shows no sidebar, tabs, buttons or footer

## Manual checks

- [ ] By eye: the SVG opened on its own looks like the neck on screen, in light and dark theme

## Working rules (unattended run)

- The decisions above are settled by the project owner: treat them as already answered, do not
  reopen them. A local choice the ticket leaves open: take the smallest option and note it. A
  load-bearing one: use the factory's decision protocol, not a guess.
- Stay inside this ticket's scope. No new runtime dependency, no backend, UI copy in English.
- Old data must keep loading: `Store.version` stays `1`, new stored fields are optional.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and
  name each one in the notes; an unexplained test change counts as weakening.
- Put logic in pure functions with Vitest tests beside the module (`src/lib/*.test.ts`);
  components' markup through `svelte/server` `render`. What needs a real browser gets a Playwright
  test under `e2e/`, using `e2e/fixtures.ts`.
- "Manual checks", where present, are for a human. Implement the behaviour, but do not tick them and
  do not fail or park the work because they have no automated test.

## Done when

- [ ] Every acceptance criterion above is met and proven by a test or a command
- [ ] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [ ] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [ ] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`
