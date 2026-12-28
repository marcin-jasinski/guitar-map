---
id: D02
question: Q02
status: decided
method: unanimous
class: local
votes: { pragmatist: B, architect: B, skeptic: B }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-1/ballots/Q02.r1.tally.md]
adr:
---
## Decision
Use B: in `fingering()`, a muted string inside the span blocks the lowest-fret barre exactly as an
open string does. The partial-barre rule is then tried, and if it does not apply the shape counts one
finger per fretted string with `barre: null`.
## Why
- The finger count, score, drawn bar, hint and ARIA labels keep one meaning. Under A the brief's
  target `3-x-3-4-x-x` would read "barred at fret 3" with a bar over the × (Fretboard.svelte:227, App.svelte:468).
- It is not an edge case: under A, 444 of 3252 shapes in standard tuning claim a barre across a mute.
- The current search cannot change, since it has no interior mutes (view.ts:415); a prototype confirmed identical results.
- No interior-mute shape is lost to the finger limit: the brief caps them at 4 played strings.
- `3-x-3-4-x-x` stays among the 19 G `dom7 shell` shapes. The brief does not mention the case, so nothing in §4 is contradicted.
## Rejected
- A: tells the player to barre across a string marked ×, in the drawing, the hint and the labels.
- C: hides the barre but still scores the shape as if it were used, so `fingers` and `barre` disagree.
- D (three variants added by the solvers): each adds a barre rule the brief does not ask for.
## Dissent
None on the choice. Risk to watch: a barre that damps the string under it is a real technique, and B
counts it as separate fingers. This moves the ranking: 43 root/type combinations differ from A (90
shapes replaced by 85 others).
## Implementation notes
- W06, `src/lib/view.ts`, `fingering()`: the span loop treats `null` like `0`
  (`shape[s] === 0 || shape[s] === null`) and takes the same exit as an open string. That exit goes
  on to the partial-barre rule from W05 (Q07: both exits), not to an early return.
- Doc comment: a barre crosses neither an open nor a muted string, since the finger would stop it.
- No change to signatures, `Board`, `Barre`, `Fretboard.svelte` or `App.svelte`.
- Tests in `src/lib/view.test.ts`:
  - G `dom7 shell` in standard tuning includes `3-x-3-4-x-x`, with `barre === null`;
  - over `chordVoicings()` for all roots and chord types in standard tuning, every string in
    `barre.from..barre.to` has a cell. Add it as a new test and leave "a barre is only claimed..." as it is.
- Do not pin complete shape lists or counts: the finger count decides some winners.
- `CONTEXT.md`, "Voicing": "played strings are adjacent" stops being true with W06; state the one-mute
  rule there, and that a barre does not cross the mute.
