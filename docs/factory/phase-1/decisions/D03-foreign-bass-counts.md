---
id: D03
question: Q03
status: decided
method: unanimous
class: local
votes: { pragmatist: A, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-1/ballots/Q03.r1.tally.md]
adr:
---
## Decision
Use A: count every pitch class in `dots`, a foreign bass included. The one-interior-mute search runs
when `dots.size >= 4`, or when no pitch class in `dots` lies 6, 7 or 8 semitones above the root. So
C/D gets the second search; C, C/E and C/G do not.
## Why
- The brief's test is "4+ pitch classes", and CONTEXT.md:71 calls a foreign bass "a fourth pitch class".
- `noteMap()` already puts the bass in `dots`, and `voicing()` already needs it for a complete shape.
- The same notes get the same shapes: C/B♭ and C7/B♭ both have 20. Under B they have 11 and 20.
- The "false 5th" is harmless: every formula has 3+ tones, so a foreign bass always makes 4+.
- Plain triads and inversions keep no interior-mute shape (prototype), as the brief requires.
- C/D gains usable shapes such as `x-5-x-5-5-3`, with no change of signature.
## Rejected
- B: gives identical note sets different shapes, and needs a way to identify the bass that `dots` lacks.
- 4+ counts the bass, the 5th test does not: always the same result as A, with more code.
- Every slash chord: gives C/E interior mutes, against the brief's 4+ pitch classes / no 5th condition.
- Only complete one-mute shapes: contradicts "Keep both winners" in the brief.
## Dissent
None on the choice. Risk to watch: more steps in the stepper, some awkward (`10-10-14-x-13-x`). C/D goes
from 8 to 19 shapes. In standard tuning A adds 7065 shapes over all foreign basses; 26% omit a tone, and
none makes a chord newly reachable or complete. 4-note chords over their own tones are similar (22% omit one).
## Implementation notes
- W06, `src/lib/view.ts`, `chordVoicings()`, signature unchanged. Compute once, before the window loop:
  `const hasFifth = [6, 7, 8].some((i) => dots.has((rootPc + i) % 12));`
  `const oneMute = dots.size >= 4 || !hasFifth;`
- Comment: a foreign bass counts on purpose (CONTEXT.md, Slash chord), and cannot pass for a 5th
  because it already makes the size 4+.
- The second search applies the same `bassPc` filter as the first. No change to `progression.ts`.
- Tests in `src/lib/view.test.ts`, standard tuning:
  - C/D (`bass: 2`) includes `x-5-x-5-5-3`, and D is the lowest note of every shape;
  - C/E (`bass: 4`) and C major have no shape with an interior mute;
  - C `major` with `bass: 10` and C `dom7` with `bass: 10` give the same shapes.
- Do not pin shape counts: they depend on the barre rules (D02, Q07).
- `CONTEXT.md`, "Voicing": with the one-mute rule, say that a foreign bass counts as a pitch class.
  `docs/USER_GUIDE.md`: chords with four or more notes, slash chords over a foreign bass included, and
  shells may show shapes with one muted inner string.
