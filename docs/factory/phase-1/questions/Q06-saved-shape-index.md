---
id: Q06
status: answered
impact: medium
blocks: [W06]
answered_by: wayfinder/tickets/032-bug-fixes.md#4-the-voicing-search-misses-standard-shapes
---
## Question
New shapes shift the index stored in old chord favorites. Append them at the end, or keep neck order?
## Context
A chord favorite stores `display.anchor`, an index into `chordVoicings()`. In the prototype G7's third
shape goes from `x-x-5-7-6-7` to `3-5-3-4-3-3`, so an old favorite opens on another shape of the same chord.
**Answer:** keep neck order. Brief §4: "Keep both winners, deduplicated, in window order." The favorite
still loads, `Store.version` stays 1, and nothing in the brief asks for a migration. The brief does not
mention this effect, so report it in `REPORT.md` and the Resolution.
## Known options
- A: Window order.
- B: Append new shapes after the old ones (contradicts brief §4).
## Constraints
Saved user data must keep loading (`.claude/factory.md`).
