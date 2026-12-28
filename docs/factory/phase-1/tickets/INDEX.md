# Phase 1 — Bug fixes: tickets

In execution order. Brief: `wayfinder/tickets/032-bug-fixes.md`.

| Id | Title | Depends on | Size | Status |
|---|---|---|---|---|
| [P1-01](P1-01-string-numbers-and-clean-favorite-load.md) | Number picker strings from the high string and load favorites without a stale selection | — | S | ready |
| [P1-02](P1-02-parse-snapshot.md) | Validate untrusted view snapshots with parseSnapshot | — | M | ready |
| [P1-03](P1-03-restore-session.md) | Restore the last active view after a refresh | P1-01, P1-02 | M | ready |
| [P1-04](P1-04-partial-barre-and-interior-mute.md) | Find partial-barre and one-interior-mute voicings | — | M | ready |
| [P1-05](P1-05-ignore-stale-pins-and-close-brief.md) | Ignore and report pinned voicings that no longer fit, and close TICKET-032 | P1-01, P1-02, P1-03, P1-04 | M | ready |
