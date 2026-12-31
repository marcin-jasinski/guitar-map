---
id: Q02
status: decided
decision: D02
impact: medium
blocks: [W06]
---
## Question
In the one-interior-mute search, may the lowest-fret barre span the muted string, counting as one
finger and being shown as a barre?
## Context
`fingering()` in `src/lib/view.ts` refuses a barre across an open string but does not look at muted
ones, because interior mutes were impossible until now. Left alone, the brief's own target
`3-x-3-4-x-x` gets a barre at fret 3 over strings 6–4, across the muted 5th string: 2 fingers instead
of 3, the hint "barred at fret 3", a bar drawn over the ×, and "barred" in the ARIA labels. Players
normally fret that shape with separate fingers. Brief §4 does not mention the case.

Prototype, standard tuning. All existing `view` and `progression` tests and the brief's named shapes
pass either way. The finger count also changes which shapes win:
- G7 shell: 19 shapes both ways, but with the barre `3-x-3-4-x-x`, `x-10-x-10-12-x` and
  `15-x-15-16-x-x` are labelled barred.
- G7: 21 shapes with it, 20 without; `x-10-x-10-12-10` is barred or not.
## Known options
- A: Leave `fingering()` as it is: the barre may cross the mute.
- B: A muted string inside the span blocks the low barre, as an open string does; then the
  partial-barre rule is tried.
- C: Count it as one finger for the score, but report `barre: null`.
## Constraints
- `3-x-3-4-x-x` must appear for G `dom7 shell` (brief, acceptance criteria).
- Partial-barre conditions are fixed; its run is of adjacent strings, so it never crosses a mute (brief §4).
- The current search has no interior mutes, so its results must not change whichever option wins.
