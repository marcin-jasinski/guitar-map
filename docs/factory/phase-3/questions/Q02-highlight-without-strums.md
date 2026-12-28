---
id: Q02
status: decided
decision: D02
impact: low
blocks: [W05]
---
## Question
With *Chords* off, does the highlighted chord still move through the progression at each chord's start?
## Context
The brief: *Chords* "off leaves only the click", and it "works as a plain metronome". It also says that the
visible step is updated "so it stays in time with the sound", and *planLap* gives a chord index "where a
strum falls". With no strum there is no sound for the highlight to follow. The highlight also drives the
neck, the guide tones and the voicing readout in `src/lib/Progression.svelte`.
## Known options
- A: It moves as usual. The player can practise the changes over the click alone, and the lap is the same.
- B: It stays where it is. The neck is still, as with a separate metronome, and the player may step by hand.
## Constraints
- During the count-in no chord has started, so the step does not move before the first chord, in either option.
- *Chords* and *Click* are independent; both off is allowed and silent.
