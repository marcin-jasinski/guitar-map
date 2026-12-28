---
id: Q08
status: answered
impact: low
blocks: [W07]
answered_by: wayfinder/tickets/038-chord-scale-links.md#what-to-build
---
## Question
How do the sevenths that C major does not have read: mMaj7, maj7♯5 and °7?
## Context
The brief gives `Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7` and the rule "lower case already says minor, so `m` is dropped and
`m7♭5` reads `ø7`".
**Answer:** apply the rule. Case comes from the 3rd; a lower-case numeral drops the leading minor `m` of the suffix; every other
suffix stays. A harmonic minor reads `iMaj7 iiø7 IIImaj7♯5 iv7 V7 VImaj7 vii°7`. The `m` of `maj7` on an upper-case numeral is
not a minor sign and stays. Triad numerals do not change (`III+`, `vii°`). Symbols keep the full suffix: `AmMaj7`, `Bm7♭5`.
## Known options
- A: As above.
- B: Reuse `numeralOf`, which gives `iim7` (the brief excludes it).
## Constraints
`numeralOf` in `src/lib/progression.ts` is unchanged.
