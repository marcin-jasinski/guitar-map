---
id: Q05
status: answered
impact: medium
blocks: [W04, W05]
answered_by: docs/factory/phase-4/reviews/holistic.md#H2
---
## Question
Does this unit have to stop `openContent` from carrying the old step into the content it opens?
## Context
**Answer:** yes. Call `resetStep()` in `openContent` (`src/App.svelte`), as the finding proposes. The rule is already in the
code: "Changing what is shown invalidates which shape or root you were on", and every root, type and scale select follows it. The
Identify links use `openContent` too, so without the fix an identified chord could open on, say, shape 5 of 10.

The change also reaches the older links: from a scale degree, "Add to overlay", "Scales that fit" and both bridges of the Progression
tab. That is intended; no existing browser test was found that expects the old step after such a link. The step is
shared by all tabs, so going back to a scale in Octaves then shows its first root, as it does after any chord change.
A plain tab switch keeps the step; do not change `switchTab`.
## Known options
- A: Reset in `openContent`, for every link.
- B: Reset only for the Identify links, leaving the others as they are.
## Constraints
One browser test: step on, follow a link, see shape 1.
