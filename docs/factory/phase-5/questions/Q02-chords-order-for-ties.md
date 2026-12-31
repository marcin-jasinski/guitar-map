---
id: Q02
status: decided
decision: D02
impact: low
blocks: [W01]
---
## Question
Which order is "`CHORDS` order" when two matches of the same rank tie: the declared picker order, or the key order of the `CHORDS` object?
## Context
TICKET-036: "Ties go by `CHORDS` order, then root order." In `src/lib/theory.ts` the types are declared in an array, in picker
order (major, minor, dim, aug, maj7, …), because an object lists integer-like keys first. `Object.keys(CHORDS)` gives
`6, 9, 11, 13, major, minor, …`. `CHORD_GROUPS` keeps the declared order and is exported.
A prototype compared the two over all 12,144 sets of 3 to 6 pitch classes with each possible bass: the first name differs in 72 of
them, and the list in 120. Example: E G A C with E lowest is Am7/E first in the declared order, C6/E first in the key order. No
example in the brief depends on it.
## Known options
- A: Declared order, read from `CHORD_GROUPS`. The same order as in the pickers.
- B: Key order of the object, `Object.entries(CHORDS)`. The literal reading; sixth and extended chords win ties.
## Constraints
A new `CHORDS` entry needs no change in `identify.ts`.
