---
lens: holistic
ticket: phase-4 (0bfcbf1..3862178)
verdict: changes
---
- id: H1
  severity: major
  confidence: 0.85
  location: src/lib/view.ts:615
  claim: In the app the voicing search takes about twice the time the brief records, because it runs on the reactive `tuning` proxy, so progressions of the new chord types freeze the page for seconds on 7- and 8-string tunings.
  evidence: App.svelte:79 holds `tuning` as `$state`, and `chordVoicings` passes that proxy to `findVoicings`, whose innermost code (`consider`, view.ts:476) calls `fretMidi(tuning, ...)` for every candidate shape. The unit tests and the 78-86 ms in the TICKET-037 Resolution use plain objects. Measured in Chromium on production builds, opening a progression by link with the types 13, m11, 11, 9, 7♭9 in turn, F♯1 + 7-string standard - 4 chords 876 ms, 8 chords 1717 ms, 16 chords 3022 ms, 32 chords (the cap) 5887 ms; on 7 strings 8 chords 741 ms and 32 chords 2447 ms. Reloading the page with the 32-chord progression took 5.6-5.7 s again, since the memo starts empty; an uncached key change costs 1-3 s. A single C13 on 8 strings takes 257-324 ms. Before the phase, with the old types, 32 chords on 8 strings took 1170 ms. With a plain copy of the tuning made once per search, the same runs gave 429, 811, 1365 and 2589 ms on 8 strings, 1236 ms for 32 chords on 7 strings, and 149 ms for C13. Edits that hit the memo are fast (under 100 ms), and old 7th chords are faster than before.
  fix: In `chordVoicings`, before calling `findVoicings`, copy the tuning into a plain object once, e.g. `{ strings: tuning.strings.map(({ note, octave }) => ({ note, octave })) }`, and pass that. No result changes. Then correct or qualify the time in the TICKET-037 Resolution as measured on plain data.
- id: H2
  severity: minor
  confidence: 0.8
  location: src/App.svelte:211
  claim: The new links between scales and chords carry the old step over, so a chord or scale opens on an arbitrary shape or root instead of the first.
  evidence: `openContent` leaves `display.anchor` alone, although App.svelte:194 says "Changing what is shown invalidates which shape or root you were on" and every root, type and scale select calls `resetStep`. Reproduced - C major, Octaves, root 5, degree V, "Open in Chord tab" shows G as "Shape 5 of 10", `x-10-12-12-12-10`; three steps on, "G Mixolydian" in "Scales that fit" opens at "Root 8 of 10", G4 to G5. A plain tab switch and the older progression bridge also keep the step, so this is inherited behaviour that the new links make common.
  fix: Call `resetStep()` in `openContent`.
