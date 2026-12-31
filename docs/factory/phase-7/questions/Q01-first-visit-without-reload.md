---
id: Q01
status: decided
decision: D01
impact: medium
blocks: [W02, W03]
---
## Question
Does the service worker take control of the page that installed it (`clients.claim()` on `activate`), or only of pages opened later?
## Context
The brief forbids `skipWaiting` and says that a new version takes over once all tabs are closed. It does not mention `clients.claim()`.
The goal in `docs/plan.md` is "After one online visit the app is installable and plays with no network".

Without a claim, the page of the first visit stays uncontrolled until it is reloaded. Probed in Chromium: open the app online, wait
until the worker is active, go offline in the same tab, click. The `tone` chunk is requested from the network and fails,
"Loading guitar sounds…" stays, and there is no sound until a reload, because `ensureLoaded` in `src/lib/audio.svelte.ts` tries once. With a claim the same
steps play from the cache. After a reload or in a new tab both variants work.

The case is real: open the app at home, walk into the rehearsal room with the tab still open, press Play.
## Known options
- A: Call `clients.claim()` on `activate`. The first tab works offline too. On an update the worker activates only when no page of the old one is
  open, so no page changes version while it runs.
- B: No claim. Slightly simpler, and the brief is followed to the letter; the first tab needs a reload before it works offline.
## Constraints
- No `skipWaiting`; an open page must keep getting its old `tone` chunk (TICKET-044).
- Registration only after `load`, so the first view is not slowed (TICKET-044).
- The acceptance test "after one visit, the page loads and plays notes with the network off" must pass; with A, add the same-tab case.
