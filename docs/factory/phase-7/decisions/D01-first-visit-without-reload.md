---
id: D01
question: Q01
status: decided
method: unanimous
class: local
votes: { pragmatist: A, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-7/ballots/Q01.r1.tally.md]
adr:
---
## Decision
Use A: on every `activate`, delete the app's old caches and then call `clients.claim()`, so the page of the first visit
also works offline without a reload. Do not call `skipWaiting`, and do not reload the page or react to `controllerchange`.
## Why
- The goal is sound with no network after one online visit (docs/plan.md:162, 176).
- Without a claim the first tab stays silent offline: `ensureLoaded` keeps its rejected promise and never tries again
  (src/lib/audio.svelte.ts:113-118).
- TICKET-044 forbids `skipWaiting` but says nothing about a claim. A claim comes from a worker that is already
  activating, so a new version still waits until all pages of the old one are closed.
- It also protects the first tab's old `tone` chunk: once controlled, that page holds back a newer worker.
## Rejected
- B, no claim: the first tab needs a reload before it plays offline.
- C, claim only on first install: an extra branch and test for a page that is no worse off when claimed.
- D, preload or retry in the page: a retry cannot work without a controlling worker; preloading gives up lazy loading of `tone`.
## Dissent
None. Risk to watch: an uncontrolled page (hard reload) older than a newly activated worker can be claimed by it. Its old
`tone` URL then misses the cache and goes to the network, as it would without a worker. Going offline before the install
finishes still fails under every option.
## Implementation notes
- `sw.js` template: `self.addEventListener('activate', (e) => e.waitUntil(deleteOldCaches().then(() => self.clients.claim())))`.
  `deleteOldCaches` (name is free) removes only caches with the app's prefix, except the current one.
- The word `skipWaiting` must not appear in `sw.js`, not even in a comment.
- Cache lookups use `{ ignoreVary: true }`. A miss goes to the network and is not stored.
- `src/main.ts`: registration only, in production, after `load`. `src/lib/audio.svelte.ts` stays unchanged.
- Offline spec, same tab: open the page, wait until `navigator.serviceWorker.controller` is not null, go offline, click, and
  assert that the sound loads and a note plays. No reload. Waiting for `ready` alone (as scope.md suggests) is not
  enough here: it can resolve before the claim.
- Offline spec, brief's case: after one visit, go offline, load the page again, play a note.
- Check once by hand that the same-tab test fails without the claim line, so the HTTP cache is not what makes it pass.
- `serviceWorkers: 'block'` in `playwright.config.ts`, `'allow'` only in the offline spec.
- Record this decision in the Resolution of TICKET-044.
