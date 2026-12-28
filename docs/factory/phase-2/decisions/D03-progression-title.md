---
id: D03
question: Q03
status: decided
method: majority
class: local
votes: { pragmatist: A, architect: B, skeptic: B }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-2/ballots/Q03.r1.tally.md]
adr:
---
## Decision
Use B: on the Progression tab, put the current chord in front of the parent scale in the export title, and
print that same text as the heading: `D7 (V7/V) — parent: C Ionian — Standard`. Do not change the heading
on screen. With an empty progression the title is `describeContent(content)` plus tuning, e.g.
`C major — Standard`.
## Why
- The neck shows one chord: `dots` in `src/lib/Progression.svelte` is built from `current`. Nothing that
  prints names that chord: the rail, the toggles and the voicing row are hidden (Q06), and the swap
  sentences ("play X instead of Y") do not say which chord they belong to.
- Under A, every step of a progression gives the same title and, by `favoriteName()`, the same file name.
- The brief's "heading plus tuning" is kept: the heading that goes on paper gains the chord. The screen
  still follows progressions-spec §4.2 (parent scale named once above the neck).
- For an empty progression, "Add a chord to begin" is an instruction, not a title.
## Rejected
- A: the image and the page do not say which chord they show.
- C: replaces the tab's heading, against the brief, and still does not name the chord.
- D (chord in the on-screen heading too): changes a screen the brief does not ask to change; the rail already marks the chord.
- E1 (add the progression summary): long for a one-line title, and the file name already carries it.
- E2 (add the step position): only helps when a chord repeats; not needed now.
## Dissent
Pragmatist (A, 0.6): the literal heading is the direct reading of the brief, and no criterion asks to name
the step. Risk to watch: the title is longer, so it must still fit the image width (Q04).
## Implementation notes
- The question's example is wrong about the scale name: `inferParent().name` is `C Ionian`, not
  `C Major (Ionian)` (`src/lib/progression.ts:131-135`, `:216`). Use `advice.name` unchanged.
- `src/lib/Progression.svelte` (W04), passed to `<Fretboard>` as `exportTitle`:
  - tuning part: `tuning.name || autoLabel(tuning)`, as in `favoriteName` (`autoLabel` is in `theory.ts`)
  - with `advice && current`: `${chordSymbolOf(prog.key, current)} (${numeralOf(prog.key, current)}) — parent: ${advice.name} — ${tuningPart}`
  - otherwise: `${describeContent(content)} — ${tuningPart}`. Guard `current`: `chordSymbolOf` fails on `undefined`.
- Print (W05): the printed Progression heading shows exactly the `exportTitle` string. Use a print-only
  element, hidden with `display: none` on screen, and hide the on-screen text and the "Solo on" button in
  `@media print`. This also replaces "Add a chord to begin" on paper.
- Do not put hidden text inside the `<h2>` in `App.svelte`: `e2e/app.spec.ts:53-75` checks its exact text,
  and Playwright's `toHaveText` counts hidden text. Whether the sidebar tabs also print the tuning is not
  decided here.
- Tests to cover: the exported SVG title contains `D7 (V7/V)` on that step and changes after stepping; in
  print media the chord text is visible and "Solo on" is not; exporting an empty progression works and is
  titled `C major — Standard`; the on-screen heading is unchanged.
- Note in `REPORT.md` that the Progression title adds the current chord to "heading plus tuning".
