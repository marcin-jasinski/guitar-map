---
id: Q09
status: answered
impact: low
blocks: [W03, W05]
answered_by: wayfinder/tickets/036-chord-identifier.md#what-to-build
---
## Question
When `onPickCell` is set, does clicking a dot still play its note?
## Context
**Answer:** no. "When set, a click anywhere on the neck reports the cell", dots included, and on Identify a second click on a position
mutes its string. In `src/lib/Fretboard.svelte` the dot's own handler calls `onPlayNote` today, so it must give way.
Enter and Space on a focused dot do the same as a click, or the keyboard and the mouse would disagree.
Without `onPickCell` nothing changes: dots play, frets centre the window, dragging selects.
## Known options
- A: The dot reports its cell only.
- B: It reports the cell and plays the note.
## Constraints
One click gives exactly one report. The unanswered `?` dot of "Name the note" must not play its note either.
