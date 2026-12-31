---
id: Q06
status: answered
impact: medium
blocks: [W06]
answered_by: wayfinder/tickets/041-capo.md#what-to-build
---
## Question
Which fret ranges does Practice offer with a capo, and what happens to a chosen range of 0–24?
## Context
`FRET_RANGES` in `src/lib/quiz.ts` is `[4, 12, LAST_FRET]`. TICKET-041: "add `lastFret(tuning)` and use it wherever `LAST_FRET` limits drawing,
searching or validating", and nothing is drawn, searched or played above it. So the third range is 0 to `lastFret(tuning)`: 0–19 with capo 5,
0–13 with capo 11. It is always longer than 0–12, so the three ranges stay different.
A capo is part of the tuning, and a tuning change brings a new question and keeps the score (`CONTEXT.md`, Practice).
## Known options
- A: The third range is the whole neck. A player on it stays on it when the capo changes, in both directions.
## Constraints
- The new question is made with the refitted range, in the same update as the tuning.
- Without a capo the ranges read 0–4, 0–12 and 0–24, as the existing tests pin.
