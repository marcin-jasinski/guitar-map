---
id: Q03
status: decided
decision: D03
impact: medium
blocks: [W06]
---
## Question
When deciding whether to run the one-interior-mute search, does a slash chord's foreign bass count as
one of the chord's pitch classes?
## Context
Brief §4: run it "only if the chord has 4+ pitch classes or has no 5th … so plain triads do not fill up
with near-duplicates". `chordVoicings()` in `src/lib/view.ts` receives `dots`, and `noteMap()` adds a
foreign bass to them, so C/D (C major over D) has four entries. A chord-tone bass such as C/E still has
three. `CONTEXT.md` calls a foreign bass "a fourth pitch class", yet "foreign to the chord".

Prototype, C/D in standard tuning: 8 shapes today. If the bass counts, 17–19 (depending on Q02), among
them `x-5-x-5-5-3` and `10-x-10-9-8-x`, both playable, but also `10-10-14-x-13-x`. If it does not, 8.
No existing test tells the two apart.
A foreign bass can also sit 6–8 semitones above the root and so look like a "5th" of a shell chord.
## Known options
- A: Count every pitch class in `dots`, bass included. No extra plumbing.
- B: Count only the chord's own tones; a foreign bass changes neither test. Needs a way to tell it
  apart (from the chord formula or a parameter).
## Constraints
- Plain triads, C major by name, get no interior-mute shape (brief, acceptance criteria).
- The bass stays the lowest sounding note, as a hard filter (`CONTEXT.md`, Voicing; TICKET-029).
- `progression.ts` `chordCandidates()` calls the same function, without a bass.
