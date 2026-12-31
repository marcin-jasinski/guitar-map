---
id: Q02
status: decided
decision: D02
impact: medium
blocks: [W02]
---
## Question
When the network is there but very slow, does a page navigation wait for it without limit, or fall back to the cached `index.html` after a set time?
## Context
TICKET-044 settles "page navigation is network-first, falling back to cached `index.html`", but not when the fallback starts. Its reason is
"Rehearsal rooms have **poor** signal", which is not the same as none. A `fetch` rejects at once when the device is offline, but
with a weak signal it can hang for a long time, and the player looks at a blank page although everything is cached.
The same question covers an answer that is an error (5xx): `fetch` does not reject on it.
## Known options
- A: Fall back only when `fetch` rejects. Least code, the plain meaning of network-first; a weak signal can block the start.
- B: Fall back also after a fixed time, such as 3 s. A weak signal delays the start by that much at most; the player may then get the
  previous version, which is complete in its cache. Costs a timer and a browser test.
- C: As B, and also fall back when the server answers with an error (5xx).
## Constraints
- Still network-first: with a working network the player gets the current page (TICKET-044).
- The cached `index.html` is never replaced by a network answer, so it always fits the cached assets.
- With nothing in the cache, the network answer or its error is passed on.
- Tests wait on conditions, not on time (`.claude/factory.md`).
