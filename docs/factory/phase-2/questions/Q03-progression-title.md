---
id: Q03
status: decided
decision: D03
impact: medium
blocks: [W04, W05]
---
## Question
What heading does a Progression-tab diagram carry in the exported image and on the printed page: only the
parent scale the tab shows today, or also the current chord?
## Context
`wayfinder/tickets/035-export-diagram.md` defines `exportTitle` as "heading plus tuning" and print as
"only heading, neck, legend and progression notes". On the other tabs the heading is
`describeContent(content)`, which says what the neck shows. On the Progression tab
(`src/lib/Progression.svelte`) the `<h2>` reads `parent: C Major (Ionian)`, or "Add a chord to begin" when
empty. The neck, however, shows the tones of one current chord. That chord is named only in the rail, which
is a sidebar and not printed. With the literal heading, diagrams of different chords of one progression
all have the same title, and nothing on the paper says which chord it is.
The file name is settled: the brief feeds `favoriteName()` to `fileSlug`, so it is also the same per step.
## Known options
- A: The literal heading plus tuning, e.g. `parent: C Major (Ionian) — Standard`; the printed page likewise.
- B: Add the current chord to the export title, and show the same text as the heading in print only, e.g.
  `D7 (V7/V) — parent: C Major (Ionian) — Standard`. The screen does not change.
- C: Use `describeContent(content)` for the export title, e.g. `C major · I – V7/V – V7 – I — Standard`:
  names the progression but not the chord.
## Constraints
- Title above the neck; print shows no buttons, so the "Solo on" button in the heading is hidden.
- An empty progression has no current chord and no parent scale; the title must still make sense.
- Use existing helpers (`chordSymbolOf`, `numeralOf`, `inferParent`); names are key-correct.
