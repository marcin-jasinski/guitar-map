---
id: Q10
status: answered
impact: low
blocks: [W04]
answered_by: wayfinder/guitar-map/progressions-spec.md#5
---
## Question
Does changing a chord's length clear its pinned voicing?
## Context
**Answer:** no. The spec: "Editing a chord's degree or quality clears only that chord's override". The length
changes neither the notes nor the shape. The helper `edit()` in `src/lib/Progression.svelte` always sets
`pin: undefined`, so the beats select must not go through it unchanged.
## Known options
- A: Keep the pin.
- B: Clear it, as for the other edits.
## Constraints
Moving a chord carries its length along with its pin.
