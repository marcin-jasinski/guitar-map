---
id: Q07
status: answered
impact: medium
blocks: [W07]
answered_by: wayfinder/tickets/039-practice-mode.md#what-to-build
---
## Question
What do the session, a refresh and an opened link do while the Practice tab is open?
## Context
**Answer:** Practice "is an extra tab id" and must not be stored as the session view. So the last view of a content tab stays
the active `content` and is what the session holds; a refresh on Practice brings that view back. The tuning is shared by the
whole app, so a change made on Practice is saved with it. A link or favorite "loads into the tab that owns its kind"
(`loadView` in `src/App.svelte`), so opening a link leaves Practice, which stops its sound and timers.

`tab` can then no longer be `Content['kind']` alone, and content is parked under its own kind, not under the tab id.
## Known options
- A: As above.
- B: Come back to Practice after a refresh. This would need the tab id in storage, which the brief rules out.
## Constraints
Going to Practice and back leaves the other tabs' content untouched, also when returning to a different tab first.
