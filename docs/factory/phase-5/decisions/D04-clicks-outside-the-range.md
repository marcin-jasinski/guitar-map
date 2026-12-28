---
id: D04
question: Q04
status: decided
method: judge
class: local
votes: { pragmatist: A }
vote_changes: {}
models: { pragmatist: sonnet, judge: opus }
tallies: [docs/factory/phase-5/ballots/Q04.r1.tally.md]
adr:
---
## Decision
Use A: in "Find the interval", ignore a click on a fret outside the chosen range. The question stays open, and the
score, the streak and the status message do not change. Mark the range on the neck with the existing window band.
## Why
- TICKET-039 asks for "any correct cell in range". A cell beyond the range is not an offered answer, so
  "The first answer counts" does not apply to it.
- The selects offer only frets in range, so mouse and keyboard can give the same answers.
- The neck always draws frets 0–24 (`src/lib/Fretboard.svelte:248`) and scrolls sideways, so stray clicks are likely.
  They should not end a streak.
- The range can be shown without new drawing code: `showWindow` and `win` draw an outlined band and bold fret
  numbers (`src/lib/Fretboard.svelte:214-220`, `254`), so it is not told by colour alone.
## Rejected
- B: ends a streak on a slip, and may call a right note wrong.
- C: accepts a cell outside the range, against the brief.
- D (A plus a status hint): not asked for; easy to add later.
- E (draw only the frets in range): a new Fretboard mode for something the band already shows.
## Dissent
None; there was one ballot. Risk to watch: an ignored click may look like a broken app. If so, add the hint of option D.
## Implementation notes
- `Practice.svelte`: pass `showWindow={true}` and `win={{ startFret: 0, width: maxFret + 1 }}`, where `maxFret` is 4, 12
  or 24. Never pass or change App's shared `win`.
- Quiz 2's `onPickCell` handler returns before any scoring when `fret > maxFret`. The question is not locked.
- `quiz.ts`: the generator counts only cells in range for "at least one correct cell". The answer check may also require
  `fret <= maxFret`, but it needs no third "outside" result.
- The fret select lists `0..maxFret`. Whether the shown root answers "Find the 8" is Q03, not decided here.
- Test in `e2e/` (W08), as part of the quiz 2 test: click a cell beyond the range and expect the score unchanged and no
  "Next"; then answer in range and expect it to count.
- `docs/USER_GUIDE.md`: one line saying that the highlighted frets are the range and that clicks beyond them do nothing.
