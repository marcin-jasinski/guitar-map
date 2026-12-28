---
id: Q01
status: decided
decision: D01
impact: medium
blocks: [W06, W07]
---
## Question
When an imported favorite has the same `id` as an existing one, does a different *name* alone make it
"different content"?
## Context
`wayfinder/tickets/045-backup-favorites.md`: "Same `id` and same content: skip. Same `id` but different
content: add it under a new id." A `Favorite` (`src/lib/store.svelte.ts`) has `id`, `name`, and the view
(`tuning`, `content`, `window`, `labelMode`, `display`). The word "content" could mean the view only or
everything but the id. The panel lets people rename favorites, so this is a common case: export, rename
one favorite, import the old file. For custom tunings the brief says "on a match the existing name wins";
for favorites it says nothing about names.

An imported name is also cut to 200 characters while renaming has no limit. If names count, a favorite
with a longer name never equals its own export and is added again on re-import.
## Known options
- A: The view only. A renamed favorite is skipped and the existing name wins, as with tunings. A name
  changed on the other device is not brought over.
- B: View and name. Nothing in the file is lost, but each renamed favorite comes back as a second copy
  under its old name. The comparison must allow for the 200-character cut.
## Constraints
- Import merges, never replaces; the same file twice adds nothing the second time (brief).
- Compare in a canonical form: stored favorites may have `undefined` fields or another key order.
- Must fit the answer to Q02.
