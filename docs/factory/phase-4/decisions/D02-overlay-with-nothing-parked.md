---
id: D02
question: Q02
status: decided
method: judge
class: local
votes: { pragmatist: B }
vote_changes: {}
models: { pragmatist: sonnet, judge: opus }
tallies: [docs/factory/phase-4/ballots/Q02.r1.tally.md]
adr:
---
## Decision
Use B: when the Chord tab has no parked content, "Add to overlay" opens the Chord tab with the new chord alone.
Do not add the default C major. When content is parked, keep all its chords and append the new one, up to 3.
## Why
- TICKET-038 section 2 adds to the tab's "parked content". `stash` starts empty (`src/App.svelte:79`), so there is
  nothing to add to.
- The C major in `DEFAULT_CONTENT` (`src/App.svelte:53`) fills an empty tab; the player did not choose it. Adding it
  would use one of 3 slots, and degree I of C major would show C twice.
- "Keeps the chords already in the Chord tab" holds: every way out of the Chord tab parks its content
  (`src/App.svelte:183, 193, 262`).
- This is a common path: after a refresh the other tabs start fresh (`docs/USER_GUIDE.md:24-25`).
## Rejected
- A (add to the default): puts a chord on the neck that the player never chose.
- C (disable until there is content): blocks the button for anyone who starts on the Scale tab; the brief disables it only at 3.
- D (A, with a flag that drops an untouched default): the same result as B with more state.
## Dissent
None (one ballot). Risk to watch: the first press does the same as "Open in Chord tab", so a player may expect to see
two chords. The next press builds the overlay.
## Implementation notes
- `src/App.svelte`, next to `openContent`: `addToOverlay(slot: ChordSlot)` reads
  `stash.chord?.kind === 'chord' ? stash.chord.slots : []` and, below 3 slots, calls
  `openContent({ kind: 'chord', slots: [...parked, slot] })`. Do not fall back to `DEFAULT_CONTENT.chord`.
- "Open in Chord tab" calls `openContent({ kind: 'chord', slots: [slot] })`. Both buttons use the root already mapped into `ROOTS`.
- Disabled at 3 parked slots, with a visible hint. `stash` is a plain object, so a `$derived` that reads only `stash`
  goes stale: make `stash` `$state`, or also read `tab`, which changes whenever the Chord tab is left.
- A C major the player has seen (Chord tab opened, nothing changed) is parked content and is kept.
- The same chord may be added twice (`scope.md`).
- e2e, required: set up two chords in the Chord tab, go to Scale, select a degree, add: three slots, the first two
  unchanged. Back on Scale the button is disabled and the hint shows.
- e2e, this decision: fresh load on Scale, select a degree, add: exactly one slot, with the chosen chord. It can share a
  test with the case above to keep the suite small.
- `docs/USER_GUIDE.md`: one sentence saying that if the Chord tab has not been opened yet, the overlay starts with that chord.
