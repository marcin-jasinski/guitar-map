---
id: TICKET-031
title: UX audit — bugs, playback fidelity, palette
label: wayfinder:task
status: closed
assignee: claude
blocked_by: []
map: null
---

Browser audit (Playwright, Chromium, light/dark, 1600px and 390px) of every tab.
Theory checked and correct: spelling (E♭ minor → C♭), diatonic triads, voicings,
slash basses (C7/E = 0-1-2-0-1-0), octave paths and runs.

## Bugs

- **B1 Clicks on the neck are dead.** `setPointerCapture` on pointerdown retargets the
  click to the `<svg>`, so clicking a note never plays it and clicking a fret never
  centres the window. Keyboard Enter still works. (Fretboard.svelte)
- **B2 Playback ≠ drawing.** A selection with no root plays the scale transposed
  (C major drawn, E major heard); arpeggio in octave mode plays C G C G C over a drawn
  C E G B C E G B C; position mode plays one octave of a two-octave box. (App.svelte)
- **B3 Window band on Voicings.** Chord tab shows the 5–9 position band and orange
  fret numbers although the window is meaningless there. (App.svelte)
- **B4 String numbers reversed.** Aria labels and the selection bar call low E
  "string 1"; guitarists number high e as 1. (Fretboard.svelte)
- **B5 Overlay badge overflow.** "1·2" spills out of its 7px circle. (Fretboard.svelte)
- **B6 First click is silent.** The sampler loads on the first sound request and drops
  it; preload on the first pointer/key gesture instead. (audio, App)

## Improvements

- **U1** Chord tab: × on muted strings and an `x-3-2-0-1-0` readout, as the
  Progression tab already has.
- **U2** Faded scale tones (triad selected) are unreadable on wood.
- **U3** Scale legend says "other chord tone" for 2/4/6 and shows "scale tone" when
  nothing is faded.
- **U4** Octave readout reads "C3 → C5" for two different anchors of the same pitch;
  name the string/fret.
- **U5** Mobile: the neck sits below the whole sidebar; show it first.
- **U6** Progression tab has no sound: strum the current chord, play the progression.
- **Palette** White on `--accent` is 3.0:1 (fails AA); use dark ink on accent.
  `--c-ext` teal reads as the 3rd's green / 5th's blue at dot size; use slate.

## Resolution

All items done and re-verified in the browser (Playwright, played pitches captured off
the Web Audio graph). Found during verification and also fixed: dragging selected the
neck's SVG text (`user-select: none`); the preload's loading line shifted the page
mid-click so the first tap missed (line now always laid out); the barre bar was
invisible on the wood (`--inlay` instead of `--ink`); Progression note dots now play.
Follow-up, same ticket: ↑↓ toggle plays scales/arpeggios up and back down; Play turns
into ■ Stop while a run sounds (runs go through `Tone.Transport` so pending notes can be
cancelled — `Sampler.releaseAll` can't, since `triggerAttackRelease` forgets its sources);
⟳ loops the progression, re-reading the chain each lap so edits are heard next time round.