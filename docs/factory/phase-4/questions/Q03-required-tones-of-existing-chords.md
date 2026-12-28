---
id: Q03
status: answered
impact: medium
blocks: [W01]
answered_by: wayfinder/tickets/037-more-chords.md#what-to-build
---
## Question
Does the required-tone filter also apply to the existing chord types, although a test says C/B♭ and C7/B♭ have the same shapes?
## Context
**Answer:** yes. The brief gives `optional: [7]` to `maj7`, `min7` and `dom7`, and "all others get none". So C major needs
its 5th and C7 does not: C/B♭ now has fewer shapes than C7/B♭ (16 and 19 in standard tuning). The last assertion of
"a foreign bass counts as a pitch class, a chord tone in the bass does not" (`src/lib/view.test.ts`) pins the
opposite, following phase-1 D03. Replace that assertion and name it in the ticket notes; the rest of the test, and
D03's rule for the one-mute search, stay.

Slash chords over a foreign bass lose many incomplete shapes (17 roots, standard tuning: C°7/D type 370 to 72, C6/D type
283 to 98), but every slash chord there still has at least one. "A slash bass is always required" was already the case.
## Known options
- A: Filter every type.
- B: Filter only the new types (contradicts the brief).
## Constraints
Name every changed test (brief, "Working rules").
