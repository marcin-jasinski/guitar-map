---
id: Q03
status: decided
decision: D03
impact: medium
blocks: [W06, W08]
---
## Question
In "Find the interval", when the question is "Find the 8", is the root cell already shown a correct answer?
## Context
TICKET-039: intervals run from ♭2 to the octave, and "Quiz 2 accepts any octave of the target". Compared by pitch class, the target
of `8` is the root's own note, so the marked root itself would be correct: the player clicks the dot on screen and scores. The rule also
decides whether the generator can count that cell for "at least one correct cell in range". In a small range or an unusual custom
tuning it can be the only one.
## Known options
- A: The shown cell is not an answer for `8`; every other cell with the root's note is. The generator asks for `8` only when such
  a cell exists. A click on the shown cell is ignored or counts as wrong; the decision should say which.
- B: Any cell with the right pitch class is correct, the shown one included. Simplest, but the question answers itself.
- C: Quiz 2 never asks for the octave. This departs from "♭2 to the octave".
## Constraints
- The first answer counts. At least one correct cell in range, in every tuning (TICKET-039).
- The click route and the string and fret selects follow the same rule.
