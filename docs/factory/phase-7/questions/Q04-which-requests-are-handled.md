---
id: Q04
status: answered
impact: medium
blocks: [W02]
answered_by: wayfinder/tickets/044-offline-pwa.md#what-to-build
---
## Question
Which requests does the worker answer, and what is precached?
## Context
All samples, guitar and bass, are precached, although online each set is downloaded only when first used (TICKET-043). That is about
2.5 MB after `load`. The worker's own downloads do not break the rule of TICKET-043, which is about what the page requests.
## Known options
- A: Precache every emitted file, `index.html` and all of `public/`; navigation network-first, other same-origin GETs cache-first.
- B: Precache the page only, and store samples when they are first used.
## Constraints
- The brief decides A. Other origins, other methods and `/_vercel/` are left alone.
- A cache miss goes to the network and is not stored (see `scope.md`, Traps).
