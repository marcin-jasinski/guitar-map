---
id: D03
question: Q03
status: decided
method: majority
class: local
votes: { pragmatist: A2, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-5/ballots/Q03.r1.tally.md]
adr:
---
## Decision
Use A: in "Find the interval" the shown root cell is never an answer, whatever the interval. Every other cell in range with the
target's pitch class is correct, so for `8` that is any other cell with the root's note, unisons on other strings included. Ask
for `8` only when such a cell exists. Picking the shown cell while the question is open is **ignored, not counted as wrong**: score,
streak and question stay as they are, and a `role="status"` message says why. This holds equally for a click, for Enter or Space
on the root dot, and for "Check" with the selects on the root.
## Why
- TICKET-039 keeps `8` in the set and accepts "any octave of the target". Leaving out only the given cell is the narrowest
  exception that stops the question from answering itself.
- For ♭2 to 7 the root never has the target's pitch class, so one rule covers all intervals.
- "The first answer counts" is about answers. The marked root is part of the question, so picking it is a slip, not an attempt.
  On other tabs a click on a dot plays it (`src/lib/Fretboard.svelte`), so a player may well click it just to hear it.
- The case for "wrong" was that an ignored "Check" would seem dead. The message removes that problem.
- The generator needs the filter in ordinary tunings: E A D G at frets 0–4 has C, C♯, D and D♯ in one cell each.
## Rejected
- A2 (picking the root counts as wrong): ends a streak for a slip on the question's own dot.
- B (the shown cell is correct): the player scores by clicking the only dot on the neck.
- C (never ask for `8`): contradicts "Intervals are ♭2 to the octave".
- D (refuse unisons of the root): adds a pitch rule for `8` that conflicts with comparing by pitch class.
- E (only the pitch 12 semitones up): contradicts "any octave of the target".
## Dissent
The pragmatist would count the shown cell as wrong, as for any other wrong cell, so that "Check" always gets a response.
Risk to watch: the message must appear on both routes, or "Check" seems broken.
## Implementation notes
Names are suggestions; the behaviour is binding.
- `src/lib/quiz.ts`: one pure helper, e.g. `answerCells(tuning, root, semitones, lastFret)`: cells in range where
  `fretMidi % 12 === (rootMidi + semitones) % 12`, minus the root cell (compare string and fret). `8` is 12 semitones.
  The generator, the check and the "show the right one" drawing all use it.
- The check has three results, e.g. `'right' | 'wrong' | 'shown'`. `'shown'` changes no state of the quiz.
- Generator: pick a root cell, keep the intervals whose `answerCells` is not empty and that do not repeat the last question, then
  pick one. No unbounded retry loop. Every range has at least five frets, so each root keeps at least three intervals.
- `Practice.svelte`: on `'shown'`, the status reads for example "That is the root. Pick another cell." Keep the question itself
  visible. Once the question is answered, picking the root does nothing and shows no message.
- Clicks outside the range are Q04's decision, not this one.
- `docs/USER_GUIDE.md`: say that the shown root does not count and that for `8` the player picks another place with its note.
- Vitest, `src/lib/quiz.test.ts`:
  - picking the root gives `'shown'` for `8` and for another interval, and leaves score, streak and question unchanged; a right
    answer after it still scores
  - for `8`, a unison on another string and an octave are both right
  - E A D G, frets 0–4, root on the A string at fret 3: `8` is not among the intervals on offer
  - a one-string tuning at 0–4 still gives questions, never `8`
  - the 500-question tests assert that `answerCells` is not empty and omits the root
- The quiz 2 keyboard test in `e2e/` can also press "Check" on the root, expect the message and an unchanged score, then answer.
