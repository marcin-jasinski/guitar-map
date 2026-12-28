---
id: Q07
status: answered
impact: low
blocks: [W05]
answered_by: wayfinder/tickets/032-bug-fixes.md#4-the-voicing-search-misses-standard-shapes
---
## Question
Does the partial-barre rule apply to both "no barre" exits of `fingering()`?
## Context
`src/lib/view.ts` returns "no barre" when fewer than two strings share the lowest fret, and when an open
string lies under the would-be barre.
**Answer:** both. Brief §4: "Where `fingering()` today returns 'no barre' for a shape with fretted notes".
The third exit, with no fretted notes, is excluded by the same sentence.
## Known options
- A: Both exits.
- B: Only the first.
## Constraints
The run ends on the highest string, has 2+ strings, and its fret is above the lowest fretted fret (brief §4).
