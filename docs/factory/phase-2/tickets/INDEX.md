# Phase 2 — Share, export and back up: tickets

In execution order, one after another. Briefs: `wayfinder/tickets/034-share-link.md`,
`035-export-diagram.md`, `045-backup-favorites.md`.

| Id | Title | Depends on | Size | Status |
|---|---|---|---|---|
| [P2-01](P2-01-encode-and-decode-view.md) | Encode a view as a URL hash and decode it back | — | S | ready |
| [P2-02](P2-02-copy-link.md) | Copy a link to the current view | P2-01 | S | ready |
| [P2-03](P2-03-open-links-and-close-brief.md) | Open shared links at startup and in a running tab, and close TICKET-034 | P2-01, P2-02 | M | ready |
| [P2-04](P2-04-export-svg-and-png.md) | Export the neck as a standalone SVG and a 2x PNG | — | M | ready |
| [P2-05](P2-05-print-and-close-brief.md) | Print the neck on a clean landscape page, and close TICKET-035 | P2-03, P2-04 | M | ready |
| [P2-06](P2-06-parse-and-merge-backup.md) | Parse backup files and merge them into the favorites | — | M | ready |
| [P2-07](P2-07-export-and-import-favorites.md) | Export and import favorites from the panel, and close TICKET-045 | P2-02, P2-04, P2-06 | M | ready |
