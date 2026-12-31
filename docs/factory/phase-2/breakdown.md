# Phase 2 — draft work items

| Id | Intent | Tasks | Size | Depends on |
|---|---|---|---|---|
| W01 | `src/lib/share.ts`: `encodeView`/`decodeView`, with round-trip, length and rejection tests | 2.1 | S | — |
| W02 | "Copy link" in `Favorites.svelte`, with a status line and a selected read-only input when the clipboard is unavailable; e2e for both | 2.2 | S | W01 |
| W03 | Open links at startup and on `hashchange`, remove the hash, show a dismissible error; e2e for link over session, untouched favorites and tunings, a second browser context, invalid link, link over a playing progression; close TICKET-034 | 2.2 | M | W02 (Q05, Q07) |
| W04 | `src/lib/export.ts` (`fileSlug`, `standaloneSvg`, PNG) and the SVG and PNG buttons with `exportTitle`/`exportName` on all tabs; unit and e2e tests | 2.3 | M | — (Q03, Q04) |
| W05 | Print button and light, landscape print stylesheet; e2e with print media; close TICKET-035 | 2.4 | M | W04 (Q03, Q06) |
| W06 | `src/lib/backup.ts`: `parseBackup` and `mergeBackup`, with tests; share the tuning parser from the store | 2.5 | M | — (Q01, Q02) |
| W07 | Export and Import buttons, status report, 5 MB limit, input reset; e2e for download and import; close TICKET-045 | 2.6 | M | W02, W06 |

Each item updates `USER_GUIDE.md`, `CONTEXT.md` and `README.md` for what it changes and ticks its plan task.
W01, W04 and W06 can start in parallel. W02 and W07 both edit `Favorites.svelte`; W03, W04 and W05 all edit
`App.svelte`, so do not run those at the same time.
