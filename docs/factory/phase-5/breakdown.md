# Phase 5 — draft work items

| Id | Intent | Tasks | Size | Depends on |
|---|---|---|---|---|
| W01 | Pure `identifyChord(midis)` with ranking, omitted 5th and foreign bass; tests for every example of the brief | 5.1 | M | — (Q02) |
| W02 | `identify` content kind in store and view (parse, name, root, dots, cells) and the Identify tab with string selects, Clear and Play; saved and loaded as a favorite; string-count reset; arrows and foreign region ignored | 5.2 | L | W01 (Q01, Q06) |
| W03 | Optional `onPickCell(string, fret)` on `Fretboard.svelte`: one report per click, no centring, no drag | 5.2 | S | — (Q09) |
| W04 | `openContent` resets the step, so content opened from another tab starts at its first shape or root (H2); browser test on an existing link | 5.2 | S | — (Q05) |
| W05 | Clicking the neck sets and mutes strings; best name, "also" list and messages; "Open in Chord tab" on each; keyboard test in `e2e/`; close TICKET-036 | 5.2 | M | W02, W03, W04 |
| W06 | Pure `quiz.ts`: questions for the three quizzes from an injected `rng`, answer check, score and streak; the 500-question tests | 5.3 | M | — (Q03, Q04) |
| W07 | Practice as a tab outside `Content` (parking, session, link, arrows), with settings, score and "Name the note", including the `?` dot that hides its name | 5.4 | L | W05, W06 (Q07) |
| W08 | "Find the interval" by click and by selects; "Hear the interval" with replay; keyboard tests in `e2e/`; close TICKET-039 | 5.4 | M | W07 (Q08) |

Run the items in sequence: W02, W04, W05, W07 and W08 all touch `src/App.svelte` or its tests.
W02 extends the `Content` union, and `Record<Tab, Content>` in `App.svelte` then needs the new tab to compile, so the kind and its tab
arrive together. Each item updates `docs/USER_GUIDE.md`, `CONTEXT.md` and `README.md` for what it changes.
