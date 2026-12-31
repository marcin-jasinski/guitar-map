---
id: Q04
status: answered
impact: medium
blocks: [W07]
answered_by: wayfinder/tickets/032-bug-fixes.md#5-a-pinned-progression-voicing-survives-changes-that-make-it-wrong
---
## Question
The existing test pins a shape that is not the chord. Does the rule bend, or the test?
## Context
`src/lib/progression.test.ts`, "a pin is a fixed column — the chain honours it and echoes pinned", puts
`[null, null, 10, 9, 8, 8]` on G7. It sounds C E G C; C and E are not in G7.
**Answer:** the test's pin changes. Brief §5 requires all sounded pitch classes to be chord tones
including the root, and its Working rules allow changing a test where the ticket changes the behaviour
it pins. Use a real G7 shape such as `[null, null, 9, 10, 8, 10]`, keep the assertions, name the change.
## Known options
- A: Change the pin in the test.
- B: Loosen the rule (contradicts brief §5).
## Constraints
An unexplained test change counts as weakening (brief, Working rules).
