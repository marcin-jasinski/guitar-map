---
id: Q05
status: answered
impact: low
blocks: [W03]
answered_by: wayfinder/tickets/034-share-link.md#what-to-build
---
## Question
What happens with a hash that is not `#v1=…`, and with an invalid link opened in a running tab?
## Context
The app uses no other hash (no `href="#…"` in `src/`). The brief says: `decodeView` returns `null` for
anything it cannot read; "after reading a hash, valid or not, remove it"; an invalid link "gives the normal
startup view" and a dismissible message.
**Answer:** every non-empty hash is read as a link. Unreadable ones, `#foo` and a future `#v2=` included, are
removed and show "This link could not be read." At startup the view is then the stored session, or
the default without one. In a running tab the current view stays as it is. An empty hash is not a link.
Removing the hash keeps the path and any query string.
## Known options
- A: Every non-empty hash is a link.
- B: Ignore hashes without the `#v1=` prefix silently; a mistyped or newer link would then fail without a word.
## Constraints
Never throw; reject hashes over 16 000 characters before decoding.
