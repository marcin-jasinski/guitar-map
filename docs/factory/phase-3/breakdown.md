# Phase 3 — draft work items

| Id | Intent | Tasks | Size | Depends on |
|---|---|---|---|---|
| W01 | Optional `Chord.beats`, `bpm` and `beatsPerBar` in the types, validated by `parseSnapshot`; tests for bounds, absent fields, link and backup round trips | 3.1 | S | — |
| W02 | `src/lib/transport.ts`: pure `planLap`, with all timing tests | 3.1 | S | W01 |
| W03 | Play progressions through the Transport with one owner, step through `Tone.getDraw()`, strum duration, looping, Stop; no `setTimeout` left; e2e for even starts across a lap, highlight and Stop | 3.2 | L | W02 (Q01) |
| W04 | BPM (number and slider), beats per bar, and beats per chord in edit mode; length in the rail when not 4; e2e for a tempo change from the next lap and for a favorite that keeps its tempo | 3.3 | M | W03 |
| W05 | Synthesised click with *Click*, *Count-in* and *Chords* toggles; extend the e2e recorder to oscillators; e2e for the plain metronome and for Stop on pending clicks | 3.2, 3.3 | M | W04 (Q01, Q02, Q03) |
| W06 | BPM and loop for Scale and Arpeggio (`gap = 30 / bpm`); e2e; close TICKET-033 | 3.4 | M | W05 (Q04, Q05) |

Each item updates `USER_GUIDE.md`, `CONTEXT.md` and `README.md` for what it changes, and the last item for
a plan task ticks it. The items run in sequence: W03, W04 and W05 all edit `Progression.svelte`, and W03,
W05 and W06 all edit `audio.svelte.ts`.
