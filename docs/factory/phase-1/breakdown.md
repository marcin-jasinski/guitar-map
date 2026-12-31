# Phase 1 — draft work items

| Id | Intent | Tasks | Size | Depends on |
|---|---|---|---|---|
| W01 | Number the tuning picker's strings from the high string; correct the comment and the two tests that pin the old numbers | 1.1 | S | — |
| W02 | Clear the selection and stop playback on every favorite load, in `App.svelte` and both load paths of `Progression.svelte`; e2e over all four tabs | 1.2 | S | — |
| W03 | Add `Snapshot` and the pure `parseSnapshot`, with round-trip and rejection tests | 1.3 | M | — (Q01, Q05) |
| W04 | Save the active snapshot to `guitar-map/session`, debounced, and restore it at startup; e2e for refresh and corrupt data; keep the existing favorite e2e test meaningful | 1.3 | M | W02, W03 |
| W05 | Partial barre in `fingering()`, with tests for `x-3-2-3-3-3`, F major and C major | 1.4 | S | — |
| W06 | Second search with one interior mute in `chordVoicings()`; narrow the adjacency test to triads and pin the one-mute rule | 1.4 | M | W05 (Q02, Q03, Q06) |
| W07 | `solveChain()` ignores pins that no longer fit; note below the neck; tests for tuning, string-count and tonality change and their reversal | 1.5 | M | W02, W06 (Q04) |
| W08 | Finish `USER_GUIDE.md` and `CONTEXT.md`, tick the plan's tasks, write the Resolution and close TICKET-032 | 1.1–1.5 | S | W01–W07 |

W02 and W04 both edit `App.svelte`; W02 and W07 both edit `Progression.svelte`; hence the order.
W07 follows W06 because its automatic voicings come from the changed search.
W01, W02, W03 and W05 can start in parallel.
