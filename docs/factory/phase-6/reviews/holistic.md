---
lens: holistic
ticket: phase-6 (44cdd39..e39a3b0)
verdict: changes
---
- id: H1
  severity: major
  confidence: 0.8
  location: src/App.svelte:246
  claim: Choosing a bass tuning with fewer strings keeps a region dragged on strings that no longer exist, so the neck goes empty under a nonsense caption and nothing plays.
  evidence: P6-07 clears a region only when the capo changes ("a plain tuning change keeps the region as today"), and P6-09 then put 4- and 5-string presets one pick away from the 6-string guitars; `setTuning` has a `recount` branch, but it only resets Identify. Reproduced in Chromium on the production build - Scale tab, standard tuning, drag over strings 1-2, frets 3-9 (8 dots), choose "Bass — standard" - 0 dots, the caption reads "Showing strings -1–0, frets 3–9.", the region's frame is drawn at y = -46, above the drawing, and Play does nothing because no cell is left. The same drag on the Progression tab gives "Showing strings -1–0, frets 3–10." and 0 dots. The same gap existed between the 7-string preset and the others, or with custom tunings; the bass presets make it a common step.
  fix: In `setTuning`, run `selection = null; progressionTab?.reset();` when `recapo || recount`, keeping the window clamp and step reset for `recapo` alone. Add a browser case, and correct the two sentences that name only the capo - CONTEXT.md, Capo entry ("a plain tuning change does none of these") and docs/USER_GUIDE.md ("until you clear it or change the capo").
- id: H2
  severity: minor
  confidence: 0.75
  location: src/App.svelte:150
  claim: With a capo or a bass, the Octaves view names a top note and a number of octaves that the drawn path does not reach.
  evidence: `topLabel` is the anchor's octave plus `display.octaves`, whatever `octavePath` drew. Before the phase every preset had a complete path for every root (0 of 12 roots failed at 1, 2 and 3 octaves, C major scale type); on the shorter necks `usableAnchors` falls back to incomplete paths. Standard tuning, capo 5, F♯ major, 3 oct - the readout says "F♯3 → F♯6" and the hint "3 octaves up from F♯3", but the path ends on D♯6, at string 1 fret 18, and has only three F♯. Counted for the major scale at 3 octaves - 4 of 12 roots in standard tuning with capo 5, 10 with capo 11, 8 on the 4-string bass without a capo; at 2 octaves, 7 on the 4-string bass with capo 11. The incomplete path itself is accepted (P6-03, P6-09), but nothing on screen says so, and docs/USER_GUIDE.md mentions it only for 4- and 5-string basses, not for a capo.
  fix: Take the top of the readout and the hint from what is drawn - when the highest drawn pitch is below `anchor.midi + 12 * display.octaves`, say that the neck ends before the last octave closes - and name the capo beside the basses in the user guide sentence.
