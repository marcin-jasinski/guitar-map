---
id: Q06
status: answered
impact: medium
blocks: [W02]
answered_by: wayfinder/tickets/033-tempo-metronome.md#what-to-build
---
## Question
How are bars, accents and repeated strums counted when chord lengths do not fill whole bars?
## Context
Three chords of 4 beats in 3/4 cross the bar lines, and a lap may end in the middle of a bar.

**Answer:** "Bars are counted from the start of the lap; the click is accented on beat 1 of each bar." So the
accent starts again with each lap, even after a short last bar. Strums are counted from the start of their
chord, not of the bar: "when it starts, and again every `beatsPerBar` beats while it lasts". A 6-beat chord
in 4/4 is strummed on its beats 1 and 5. In 6 the accent is on beat 1 only, and `60 / bpm` is one beat in
every meter. The count-in is one whole bar, so it does not move the accents.
## Known options
- A: As above.
- B: Carry bars across laps, or round the lap up to a whole bar.
## Constraints
All of this is tested in `transport.test.ts`.
