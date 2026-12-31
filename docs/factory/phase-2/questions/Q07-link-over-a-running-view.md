---
id: Q07
status: answered
impact: medium
blocks: [W03]
answered_by: wayfinder/tickets/034-share-link.md#what-to-build
---
## Question
When a link opens in a running tab, what happens to playback, the dragged selection and the stored session?
## Context
The brief: opening the link "shows exactly the same view" and "a later refresh restores the session rather
than the old link". TICKET-032 §2 already settled the same case for favorites: a load stops playback and
clears the selection.
**Answer:** as for a favorite load: stop the scale run and the progression playback, clear the selection on
every tab, switch to the tab that owns the content. The opened view then becomes the active view, so the
normal session save stores it and a refresh keeps it, with any later changes. Favorites and custom
tunings are not written.
## Known options
- A: Same as a favorite load.
- B: Keep the selection or playback; the neck would not show the linked view.
## Constraints
`Progression.svelte` keeps its own playback and selection, which `App.svelte` cannot reach today; the
implementer chooses how to reset them.
