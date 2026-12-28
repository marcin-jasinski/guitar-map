---
lens: holistic
ticket: phase-1
verdict: changes
---
- id: H1
  severity: major
  confidence: 0.95
  location: src/lib/Progression.svelte:128
  claim: Shortening a progression while it plays leaves `step` past the end, and `parseSnapshot` then rejects the saved session, so a refresh loses the whole view.
  evidence: The timers in `lap()` come from the old chain and set `prog.step = i` unchecked; `loadPreset` (line 170) and `remove` (line 213) do not stop them. The out-of-range step predates the run, but P1-03 now stores it and `store.svelte.ts:263` returns null for it. Reproduced in Chromium on a build of HEAD, key G. (a) Play the default 4 chords, load preset "ii–V–I" during the first chord, let it end. (b) Same, but remove one chord in the editor. Both store step 3 of 3 chords, no chord is highlighted and no voicing is shown, and a reload opens "C Major (Ionian)" on the Scale tab. The control run without the edit restores correctly. This breaks "After a refresh the last active view is back" (TICKET-032 §3).
  fix: In the timer, set the step only if it still exists (`if (i < prog.chords.length) prog.step = i;`). Keep `parseSnapshot` strict. Add a browser test for one of the two cases.
- id: H2
  severity: minor
  confidence: 0.7
  location: src/App.svelte:490
  claim: The hint "Nothing complete fits here — omits …" is now often shown for a one-mute shape while a complete shape in the same five frets is also in the list.
  evidence: `chordVoicings` used to give one winner per window; P1-04 adds a second, which may omit a tone when the first is complete. C/D (`major`, bass 2) in standard tuning, shape 12 is `x-x-12-x-13-12` and shows "omits G", while shape 8 `10-10-10-9-x-x` is complete within frets 9-13. Counted over all roots, chord types and basses in standard tuning, shapes with this false hint went from 5737 of 37680 to 18724 of 68402. Without a slash bass it is practically unchanged (29 to 31).
  fix: Reword the hint to what is always true, e.g. "This shape omits G."
- id: H3
  severity: minor
  confidence: 0.8
  location: README.md:33
  claim: The README module table still describes `store.svelte.ts` as only "Favorites and custom tunings in `localStorage`".
  evidence: P1-02 and P1-03 added `parseSnapshot` and the `guitar-map/session` view to that module; the CONTEXT.md row for it was updated, the README row was not. `.claude/factory.md` lists README.md under `docs_to_update`.
  fix: Change the row to "Favorites, custom tunings and the last active view in `localStorage`; validates untrusted views".
