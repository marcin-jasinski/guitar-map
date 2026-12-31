---
id: Q05
status: answered
impact: low
blocks: [W02]
answered_by: wayfinder/tickets/037-more-chords.md#acceptance-criteria
---
## Question
The brief's pruning rule never applies. May the search prune in another way?
## Context
The brief: "Skip branches whose fretted span already exceeds `MAX_SPAN`". `VOICING_WINDOW` is 5 frets, so fretted notes are
at most 4 frets apart, and `MAX_SPAN` is 5. The rule is correct but skips nothing.

**Answer:** yes, any pruning that gives equal results. The acceptance criterion is that "pruned and memoised results equal
those of the plain search", and the brief sets no time limit, only that the G13 time is recorded. Keep the span rule,
which is cheap and protects a wider window. Also skip branches that already have too many inner mutes, or more than
`MAX_PLAYED_WITH_MUTE` strings: in a prototype this gave equal results in 198 of 198 cases and cut G13 on
8 strings from 156 to 114 ms. Counting fingers early may save more, but a barre can lower the count, so
only a safe lower bound may be used. State in the Resolution that the span rule alone has no effect.
## Known options
- A: The span rule plus other exact pruning.
- B: The span rule only; the memo does the work.
## Constraints
Same shapes, same order, same winner on a tie. Memo capped at 200 entries.
