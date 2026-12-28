---
id: Q06
status: answered
impact: low
blocks: [W05]
answered_by: wayfinder/tickets/035-export-diagram.md#what-to-build
---
## Question
Which elements under the neck are the "progression notes" that print?
## Context
The brief's list is closed ("leaves only heading, neck, legend and progression notes"), and the criterion
allows no buttons. `Progression.svelte` has under the neck: layer toggles, the `.hint`, the voicing stepper
row, the swap sentences (`.swaps`) and `.warn` lines. `wayfinder/guitar-map/progressions-spec.md` §4.2
calls the swaps the sentences under the neck.
**Answer:** print the swap sentences and the `.warn` lines (loose parent scale, wide reach, pins). Hide the
toggles, the voicing stepper, and the `.hint` on all tabs: it explains the screen controls.
The Progression tab has no legend and does not get one. How the current chord is named is Q03.
## Known options
- A: Swaps and warnings only.
- B: Also the hint and the voicing readout; both are outside the brief's list.
## Constraints
Light colours always, landscape, no sidebar, tabs, buttons or footer.
