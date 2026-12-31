---
id: Q03
status: answered
impact: high
blocks: [W02, W03]
answered_by: wayfinder/tickets/044-offline-pwa.md#what-to-build
---
## Question
When does a new version of the worker take over, and is the player told?
## Context
An open page may still need its old `tone` chunk, whose name changes with its contents.
## Known options
- A: It waits until all tabs are closed, then deletes old caches on `activate`. No message.
- B: `skipWaiting`, with or without a "reload" message.
## Constraints
- The brief decides A: no `skipWaiting`. It asks for no message, so none is added; the user guide explains it.
