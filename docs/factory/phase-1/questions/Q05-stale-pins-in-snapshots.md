---
id: Q05
status: answered
impact: high
blocks: [W03]
answered_by: wayfinder/tickets/032-bug-fixes.md#5-a-pinned-progression-voicing-survives-changes-that-make-it-wrong
---
## Question
Does `parseSnapshot` reject a progression whose pin does not fit the snapshot's tuning?
## Context
Brief §3 says it "validates everything" but does not list pins. Brief §5 says a stale pin is never
deleted, since "going back to the old tuning revives it". A snapshot taken after a tuning change
therefore legitimately holds a pin of the wrong length.
**Answer:** no. Check only that a pin is well formed: 4–8 entries (the string counts a tuning may have),
each `null` or an integer fret 0–`LAST_FRET`. Malformed pins make the snapshot `null`. Whether a pin
fits is `solveChain()`'s decision. Add a test that a 6-entry pin on a 7-string tuning round-trips.
## Known options
- A: Check form only.
- B: Check against the tuning (would lose the session on refresh).
## Constraints
Do not delete the pin (brief §5).
