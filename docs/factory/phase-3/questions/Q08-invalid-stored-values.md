---
id: Q08
status: answered
impact: medium
blocks: [W01]
answered_by: src/lib/store.svelte.ts#parseSnapshot
---
## Question
What happens to a session, link or backup entry whose `bpm`, `beatsPerBar` or `beats` is out of range?
## Context
**Answer:** the whole view is refused, as for every other field: `parseSnapshot` returns "`null` if any part of
it is invalid" (TICKET-032 §3), and the brief says that it "validates the new fields". It does not clamp.
Absent or `undefined` fields are valid and stay absent. Ranges, from the brief: `bpm` an integer 40–240,
`beatsPerBar` one of 2, 3, 4, 6, `beats` an integer 1–16.
## Known options
- A: Refuse the view.
- B: Clamp the value, or drop only that field.
## Constraints
The controls must therefore never store an invalid value (see the traps in `scope.md`).
