# Phase 6 — draft work items

| Id | Intent | Tasks | Size | Depends on |
|---|---|---|---|---|
| W01 | Pure fret-to-x mapping with its inverse, and a `lefty` prop on `Fretboard.svelte` that mirrors everything placed by x; render and round-trip tests; markup unchanged when off | 6.1 | M | — |
| W02 | "Left-handed neck" checkbox in `TuningPicker`, stored in `Store.settings`, passed to the neck on all six tabs; scroll to the nut; ← → and ◄ ► in screen direction with "lower frets" / "higher frets"; browser tests; close TICKET-040 | 6.2 | M | W01 |
| W03 | `Tuning.capo` and `lastFret(tuning)` in `theory.ts`, `view.ts` (with the voicing memo) and `progression.ts`; tests for the F♯2, G-shape and fret-19 criteria | 6.3 | M | — |
| W04 | Capo in saved data: `parseTuning` and `parseSnapshot` limits, `collectTuning` and `mergeBackup` without it, `favoriteName` with it | 6.3 | S | W03 (Q07) |
| W05 | The neck with a capo, in both orientations: shorter, capo bar and label, shifted inlays, sounding open-string names | 6.4 | M | W01, W03 |
| W06 | "Capo" select on every tab: kept when the tuning changes, re-clamps the window and resets the step; Identify frets and selects, the dragged region and the Practice ranges follow `lastFret`; browser test | 6.4, 6.3 | L | W02, W04, W05 (Q02, Q06) |
| W07 | Shape names in the heading of the Scale, Chord and Arpeggio tabs and in the progression rail; close TICKET-041 | 6.4 | S | W06 (Q01, Q08) |
| W08 | Four bass presets, pure `instrumentFor`, picker groups Guitar, Bass, Yours; views tested on 4, 5 and 6 bass strings | 6.5 | S | W06 |
| W09 | Bass samples with their `LICENSE.md`, fitted to 1 MB — or the fallback, see below | 6.6 | S | (Q04, Q05) |
| W10 | A second sampler in `audio.svelte.ts`, loaded when a bass tuning is first used, told by `App.svelte`; browser tests on requests; close TICKET-043 | 6.6 | M | W08, W09 (Q03) |

Run the items in sequence: W02, W06, W07, W08 and W10 share `src/App.svelte` or `TuningPicker.svelte`.
Each item updates `docs/USER_GUIDE.md`, `CONTEXT.md` and `README.md` for what it changes.

## Task 6.6: two paths
- **Licensed path (expected).** The planner found the licence stated at the source and downloaded the files without trouble (Q05).
  W09 checks it again, commits the samples and `LICENSE.md`; W10 follows as written.
- **Fallback.** If W09 finds the licence unclear or cannot get the files, it commits no samples. W10 then shrinks: no second
  sampler, bass keeps the guitar samples, `instrumentFor` stays with its tests, and the user guide says the bass sounds
  through guitar samples. The Resolution of TICKET-043 and `REPORT.md` say so at the top. The browser test "no bass
  sample is requested on guitar tunings" stays, since it also holds then.
