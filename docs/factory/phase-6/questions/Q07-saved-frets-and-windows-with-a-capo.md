---
id: Q07
status: answered
impact: medium
blocks: [W04]
answered_by: wayfinder/tickets/041-capo.md#what-to-build
---
## Question
Against which last fret does `parseSnapshot` check windows, Identify frets and pins when the tuning has a capo?
## Context
`parseWindow` and `parseFrets` in `src/lib/store.svelte.ts` check against 24 without knowing the tuning. TICKET-041 wants `lastFret(tuning)` wherever
`LAST_FRET` limits validating. TICKET-032 §3 refuses a view with any invalid part, and TICKET-036 already refuses Identify frets that do not fit the
tuning. For pins TICKET-041 says "ignored by the TICKET-032 rule. Add nothing here", and TICKET-032 §5 keeps a pin that does not fit.
## Known options
- A: The window and the Identify frets are checked against `lastFret(tuning)`, and a view beyond it is refused. Pins keep their form check, 0–24;
  `pinFits` uses `lastFret(tuning)` and ignores what does not fit.
## Constraints
- A capo is a whole number from 1 to 11; anything else refuses the view, `0` and `null` included.
- Every view the app can save must parse, so the window is clamped on every capo change, whatever tab is open.
- Views without a capo parse exactly as before.
