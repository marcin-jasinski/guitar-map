# Phase 4 — draft work items

| Id | Intent | Tasks | Size | Depends on |
|---|---|---|---|---|
| W01 | `optional` on `CHORDS` (`maj7`, `min7`, `dom7`); required tones passed by all three callers of `chordVoicings()`; filter, then the unfiltered fallback; truthful omits hint | 4.1 | M | — |
| W02 | Exact pruning and a 200-entry memo for `chordVoicings()`; test against the plain search and for spelled `omits` | 4.1 | S | W01 |
| W03 | The 17 chord types and tension labels; tests for spelling, labels, required shapes, all preset tunings and guide voices; `isDiminished` fix | 4.2 | M | W02 |
| W04 | Group on each chord entry; `<optgroup>` in the Chord, Arpeggio and Progression selects | 4.2 | S | W03 |
| W05 | `parseChord()` accepts the common spellings; every type's own symbol parses back; close TICKET-037 with the G13 time | 4.3 | S | W04 |
| W06 | Six scales, the fixed list of nine for `inferParent()`, grouped scale select; tests for spelling, triads, all views and playback; close TICKET-042 | 4.4 | M | — (Q01) |
| W07 | Pure `diatonicChords(root, scale, size)` matched against `CHORDS`, with numerals; `diatonicTriads` as a wrapper | 4.5 | S | W03, W06 |
| W08 | `sevenths?` on the scale content, validated; Triads / 7ths switch; four highlighted notes and the legend | 4.5 | M | W07 |
| W09 | "Open in Chord tab" and "Add to overlay", with roots mapped into `ROOTS`; e2e for the overlay | 4.6 | M | W08 (Q02) |
| W10 | Pure `scalesFor()` and the "Scales that fit" list on the Chord and Arpeggio tabs; close TICKET-038 | 4.7 | M | W09 |

Each item updates `USER_GUIDE.md` and `CONTEXT.md` for what it changes, and the last item for a plan task ticks it.
W06 touches `theory.ts` and `App.svelte`, as W03 and W04 do, so run the items in sequence. W09 builds the root
mapping that W10 uses.
