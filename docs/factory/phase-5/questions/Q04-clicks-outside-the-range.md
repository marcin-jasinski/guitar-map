---
id: Q04
status: decided
decision: D04
impact: low
blocks: [W06, W08]
---
## Question
In "Find the interval", what does a click outside the chosen fret range do: nothing, or count as a wrong answer?
## Context
The neck always draws frets 0–24, and `onPickCell` reports a click anywhere on it. The range may be 0–4 or 0–12. TICKET-039 says "Click any
correct cell in range" and "The first answer counts", but not what a click beyond the range is, not even when its note is right.
The selects for the keyboard can simply offer the frets in range.
## Known options
- A: Ignore it. The question stays open, and a slip does not end a streak.
- B: Count it as a wrong answer, whatever its note.
- C: Judge it by its note alone, so a right note outside the range is correct.
## Constraints
- C contradicts "in range" for a right note.
- The player must be able to see which frets are in range.
