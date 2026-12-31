---
id: D02
question: Q02
status: decided
method: unanimous
class: local
votes: { pragmatist: A, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-2/ballots/Q02.r1.tally.md]
adr:
---
## Decision
Use A: when an imported favorite's `id` is already taken, skip it and count it as "already here" if any
favorite that was in the store before this import has the same view (D01's `viewKey`), under any id.
Otherwise add it under a new `crypto.randomUUID()`, keeping its name. An entry whose `id` is not taken is
always added unchanged. An entry that repeats an earlier entry of the same file (same `id`, same view) is
also skipped and counted as "already here".
## Why
- It adds one condition, on the clash path only, to the brief's rule (TICKET-045, "Same `id` ...").
- The second import adds nothing: after the first, every `id` in the file is taken and every view is stored.
- The empty-store round trip stays identical: an exported list with unique ids never clashes.
- The panel split on "any existing favorite": the store before the import, or the result so far. The judge
  chose the store before the import. With store `a:X` and file `[b:Y, a:Y]`, the other reading drops `a:Y`,
  but keeps both if the file lists them the other way round. This one keeps both in either order.
- The repeat rule closes a gap in that reading: file `[a:Y, a:Y]` with store `a:X` would add Y twice.
## Rejected
- B: collapses same-view favorites on import into an empty store, against an acceptance criterion.
- B compared with the old store only: drops favorites with an unknown id, which the brief does not ask for.
- C, and suffix ids: a new id format (C also needs a hand-written hash) for no gain in the required cases.
- A stored origin id: changes the saved format for a rare case.
- One-to-one matching: extra bookkeeping for a rare case.
- A with names compared: renaming the added copy would make the next import add it again.
## Dissent
None on the option. Accepted limits, neither of which loses data:
- if the person deletes the original `a` and imports again, Y returns under `a` beside its earlier copy;
- passing backups between two devices after a clash can add a same-view twin.
A clashing entry whose view was already saved under another name is not added, so its name is not brought over.
## Implementation notes
- `src/lib/backup.ts`, in `mergeBackup`, with D01's `viewKey`:
  ```ts
  const favorites = [...store.favorites];
  const ids = new Set(favorites.map((f) => f.id));
  const here = new Set(store.favorites.map(viewKey)); // before the import; never add to it
  const seen = new Set<string>();                     // id + view of the file's own entries
  let already = 0;
  for (const fav of backup.favorites) {
    const k = viewKey(fav);                           // never null: parseBackup validated it
    const entry = JSON.stringify([fav.id, k]);
    if (seen.has(entry) || (ids.has(fav.id) && here.has(k))) { already++; continue; }
    seen.add(entry);
    const added = ids.has(fav.id) ? { ...fav, id: crypto.randomUUID() } : fav;
    ids.add(added.id);
    favorites.push(added);
  }
  ```
- A stored favorite that cannot be read puts `null` in `here`; no imported entry has a `null` key, so it matches nothing.
- Do not change `store` or `backup`.
- Vitest, `src/lib/backup.test.ts` ("twice" = merge the same file into the first result):
  - store `a:X`, file `a:Y`, twice: first adds 1 under a new id, second adds 0 and counts 1 already here;
  - the same, with the added copy renamed in between: second adds 0;
  - store `a:X`, file `[b:Y, a:Y]` and `[a:Y, b:Y]`, twice: both added, second adds 0;
  - file `[a:X, a:Y]` into an empty store, twice: two favorites, unique ids, second adds 0;
  - store `a:X`, file `[a:Y, a:Y]`: 1 added, 1 already here;
  - unknown id whose view is stored under another id: added;
  - empty store, file with two same-view favorites under different ids: both kept, list identical to the file;
  - unreadable stored `a`, file `a:Y`, twice: second adds 0.
- `docs/USER_GUIDE.md`: one sentence that importing the same file again adds nothing. Do not promise this
  after favorites were deleted: those come back.
