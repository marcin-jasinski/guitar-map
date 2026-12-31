---
id: D01
question: Q01
status: decided
method: unanimous
class: local
votes: { pragmatist: A, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-2/ballots/Q01.r1.tally.md]
adr:
---
## Decision
Use A: "content" means the whole view, i.e. the `Snapshot` (`tuning`, `content`, `window`, `labelMode`,
`display`), without `id` and `name`. Compare both sides through `parseSnapshot`. An imported favorite with
the same `id` and the same view is skipped and counted as "already here", whatever its name; the stored
favorite, name included, stays unchanged.
## Why
- The code already draws this line: `Snapshot = Omit<Favorite, 'id' | 'name'>` (`src/lib/store.svelte.ts:64-65`).
- It is the brief's own rule for tunings, "on a match the existing name wins" (TICKET-045). For favorites
  the brief is silent on names, so this is the closest rule, not a quoted one.
- The app only renames or deletes a saved favorite, never edits its view (`src/lib/Favorites.svelte:25-35`).
  So same `id` with another name is one favorite renamed; B would bring it back as a twin under the old name.
- The 200-character cut cannot cause a duplicate, because names are not compared.
## Rejected
- B: an ordinary rename followed by an import creates a duplicate, and it needs a special case for the cut.
- B variants (ignore automatic names; cap renames at 200): more rules, and the cap changes renaming, which is outside the brief.
- View only, but take the file's name: replaces stored data, against "merges, never replaces".
- Only the `content` field: drops favorites that differ in tuning, window, label mode or display.
## Dissent
None. Risk to watch: a rename made on the other device is not brought over, and the status line counts that
favorite as "already here". The user guide must say so.
## Implementation notes
- `src/lib/backup.ts`, private helper:
  `const viewKey = (f: unknown): string | null => { const s = parseSnapshot(f); return s && JSON.stringify(s); }`
- `null` equals nothing. Stored favorites are not validated on load, so one can give `null`: keep it in the
  result unchanged, and treat an imported entry with its `id` as a clash.
- `tuning.name` is part of the view: compare it as `parseSnapshot` returns it, with no stripping.
- Cut an imported `name` to 200 only when building the imported `Favorite`; never cut a stored name.
- Q02 should use this same `viewKey` as its meaning of "same content". Q02 itself is not decided here.
- Vitest, `src/lib/backup.test.ts`:
  - rename a favorite, merge the older backup: 0 added, counted as already here, new name kept;
  - a stored name over 200 characters, export and re-import: 0 added, stored name still full length;
  - same `id`, only `tuning` or only `window` different: both kept;
  - other key order and `display: undefined` on the stored side: counts as the same;
  - an unreadable stored favorite with the same `id`: kept unchanged, and the imported one is added.
- `docs/USER_GUIDE.md`: for a favorite that is already here, import keeps its current name.
