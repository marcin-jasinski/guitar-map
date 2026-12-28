---
id: Q04
status: answered
impact: low
blocks: [W04]
answered_by: wayfinder/tickets/035-export-diagram.md#what-to-build
---
## Question
Is "2× the viewBox size" measured on the on-screen neck or on the exported SVG, which also has a title?
## Context
The live viewBox in `Fretboard.svelte` has no room for a title: the wood starts 14 units from the top.
The brief wants the title above the neck in the exported image, and a PNG drawn from that SVG.
**Answer:** the exported SVG. `standaloneSvg` extends its viewBox upwards for the title, `width` and `height`
match it, and the PNG is exactly 2× that viewBox. The panel background covers all of it.
## Known options
- A: The exported SVG's viewBox, title band included.
- B: The live viewBox, which would overlap or cut the title.
## Constraints
The whole neck is exported, even when scrolled out of view.
