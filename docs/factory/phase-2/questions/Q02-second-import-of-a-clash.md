---
id: Q02
status: decided
decision: D02
impact: medium
blocks: [W06, W07]
---
## Question
How does a second import of the same file recognise a favorite that the first import added under a new id
because of an `id` clash?
## Context
Two rules of `wayfinder/tickets/045-backup-favorites.md` collide when applied literally. Store has
id `a` with view X, the file has id `a` with view Y. The first import adds Y under a new id. On the second
import, id `a` still holds X, which differs from Y, so Y would be added again, against the criterion
"Importing the same file twice adds nothing the second time". `mergeBackup(store, backup)` needs one more
rule, and it decides which duplicates people see.
## Known options
- A: On a clash only, skip the entry if any existing favorite has the same content (as defined by Q01).
  Entries with an unknown id are always added.
- B: Skip any imported entry whose content already exists under any id. Simplest rule, but two favorites
  deliberately saved with the same view collapse into one, so "export then import into an empty store
  gives identical favorites" fails unless entries are compared only with the store before the import.
- C: Derive the new id from the old id and the content, so the second import meets the same id and the
  same content. Needs a stable hash, and an entry edited or deleted later behaves differently from A.
## Constraints
- Export then import into an empty store gives identical favorites; a clash keeps both (acceptance criteria).
- Ids must be unique in the result, also when one file repeats an id: the list is keyed by `fav.id`.
- `mergeBackup` is pure and does not change the store. No new dependency.
- "Already here" counts must stay truthful in the status line.
