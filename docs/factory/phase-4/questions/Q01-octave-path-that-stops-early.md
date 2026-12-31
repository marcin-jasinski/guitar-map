---
id: Q01
status: decided
decision: D01
impact: medium
blocks: [W06]
---
## Question
In octave mode, may a new scale be drawn as a path that stops before the requested octaves, or must the path finder be fixed?
## Context
TICKET-042 asks that "Position, octave and whole-neck views draw every new scale in every preset tuning, and playback
gives exactly the drawn pitches". `octavePath()` in `src/lib/view.ts` moves to the next string after three notes, even
when that string's open note is already above the wanted pitch. It then runs through all the strings and stops.
`usableAnchors()` hides such roots, but if no root works it offers them all.

Measured over 8 preset tunings, 17 roots and 1–3 octaves (408 cases per scale): 1 and 2 octaves always have a complete
path. At 3 octaves some cases have none, although the neck reaches the pitch:
- today: 4 cases for Major, 6 for Dorian (DADGAD, Open G and Open D, roots D♯ and E♭);
- new: Whole tone 0, Phrygian dominant 6, Altered 8, Major blues 9, whole–half 9, half–whole 16.

Half–whole fails in standard tuning too: from F it draws 9 of 25 notes, while the readout says three octaves.
Playback follows the drawn notes, so it also stops early. The same rule hides some low roots, such as half–whole from open E.
## Known options
- A: Leave `octavePath()` alone. The test asks for a non-empty board and playback equal to it; the limit is noted.
- B: Do not leave a string while the next one cannot play the pitch: allow a fourth note there. Fixes old scales too.
  Paths that are complete today should not change, but more roots become usable, so a saved `display.anchor` can
  point to another root.
- C: As B, but only when no root gives a complete path. No saved view that is complete today changes; low roots stay hidden.
## Constraints
- "Every new scale in every preset tuning" (TICKET-042); existing tests pass (at most 3 notes per string and reach 4 for
  C major over 2 octaves).
- Saved data must keep loading, `Store.version` stays 1. Shapes are computed, never authored per tuning.
