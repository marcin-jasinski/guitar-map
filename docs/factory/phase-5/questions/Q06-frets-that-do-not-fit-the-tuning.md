---
id: Q06
status: answered
impact: medium
blocks: [W02]
answered_by: wayfinder/tickets/036-chord-identifier.md#what-to-build
---
## Question
What happens to an Identify fret list whose length differs from the number of strings?
## Context
**Answer:** two cases.
- In the running app: "If the string count changes, reset to that default": `x-3-2-0-1-0` for any tuning with 6 strings, DADGAD
  included, otherwise all muted. This also holds when the count changes on another tab while the frets are parked. A change of tuning with
  the same count keeps the frets.
- From a link, the session or a backup: the content has "one entry per string", so a different length is invalid, and
  `parseSnapshot` returns `null` "if any part of it is invalid" (TICKET-032 §3). `parseContent` does not see the tuning, so the
  lengths are compared in `parseSnapshot`. Each entry is `null` or a whole number 0–24.

This differs from a pinned voicing, which is kept although it does not fit. That exception is TICKET-032 §5, for pins only.
## Known options
- A: As above.
- B: Repair a wrong length when loading, by falling back to the default.
## Constraints
The app must never store a view it would refuse to load, so fit the frets before the session is saved.
