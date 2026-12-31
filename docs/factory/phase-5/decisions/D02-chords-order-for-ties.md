---
id: D02
question: Q02
status: decided
method: judge
class: local
votes: { pragmatist: A }
vote_changes: {}
models: { pragmatist: sonnet, judge: opus }
tallies: [docs/factory/phase-5/ballots/Q02.r1.tally.md]
adr:
---
## Decision
Use A: matches of the same rank go by the declared picker order of the chord types, read from the exported `CHORD_GROUPS`
without its `Shell` group, and then by root order. Do not use the key order of the `CHORDS` object, and do not change `theory.ts`.
## Why
- `src/lib/theory.ts:112` says the types are declared "in picker order" in an array because an object would list keys such as `6`
  and `13` first. The declared order is the chosen one; the key order is a side effect of JavaScript.
- `CHORD_GROUPS` (`theory.ts:152`) keeps that order, and `theory.test.ts` checks that it holds every key of `CHORDS`. A new
  entry therefore needs no change in `identify.ts`.
- With B, `6`, `9`, `11` and `13` would win ties only because their keys look like integers.
- No example in TICKET-036 depends on the choice: C6 comes before Am7/C by rank, not by a tie.
## Rejected
- B: the literal reading of "`CHORDS` order", but that order was not chosen by anyone and differs from the pickers.
- C: the same order as A, with an extra export that is not needed.
- D: an own priority list in `identify.ts` would need an edit for each new chord type.
## Dissent
None. Risk to watch: the owner may have expected the sixth chord before the seventh in a tie (E G A C with E lowest).
## Implementation notes
- In `src/lib/identify.ts`:
  `const TYPES = CHORD_GROUPS.filter(({ label }) => label !== 'Shell').flatMap(({ types }) => types);`
  with a comment that TICKET-036's "`CHORDS` order" is the declared picker order, not the key order of the object.
- Sort by rank, then index in `TYPES`, then root order `C C♯ D E♭ E F F♯ G A♭ A B♭ B`. Looping over types outside and roots
  inside, followed by a stable sort on rank, gives this. Apply the limit of 6 after sorting.
- Tests in `src/lib/identify.test.ts`: E G A C with E lowest lists Am7/E before C6/E (this pins the decision); C E G A with C
  lowest gives C6 first and also lists Am7/C; no match has a shell type.
- Record this reading in the Resolution of TICKET-036.
