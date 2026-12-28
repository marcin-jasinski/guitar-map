---
id: Q04
status: decided
decision: D04
impact: medium
blocks: [W06]
---
## Question
While a scale or arpeggio loops, do changes (BPM, root, scale, position, selection, ↑↓) apply from the next
lap, or only after Stop and Play?
## Context
The brief adds "a BPM control and a loop toggle" to these tabs and gives only `gap = 30 / bpm`. Its rule
"changes apply from the next lap" is written for progressions. Today `play()` in `src/App.svelte` computes
the notes once, and `playSequence` schedules them all; a run is short, so changes never mattered. With a
loop they do: a player may step to the next position while it sounds. `docs/USER_GUIDE.md` says "Playback
follows what's actually drawn".
## Known options
- A: Each lap reads everything again, so the next lap plays what is drawn, at the current tempo.
- B: Each lap reads only the BPM again; the notes stay as they were at Play.
- C: Everything is fixed at Play.
## Constraints
- Leaving the tab, or loading a favorite or link, stops playback (brief).
- If a selection leaves no notes, playback stops; it must not loop with zero length.
- Switching loop off finishes the current lap, as ⟳ does for progressions.
- At 100 BPM with loop off, playback is exactly as today.
