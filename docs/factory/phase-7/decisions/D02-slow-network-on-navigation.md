---
id: D02
question: Q02
status: decided
method: unanimous
class: local
votes: { pragmatist: C, architect: C, skeptic: C }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-7/ballots/Q02.r1.tally.md]
adr:
---
## Decision
Use C: answer a page navigation from the network, but give the cached `index.html` when `fetch` rejects, when the complete answer
has not arrived within 3 s, or when the server answers with status 500 or higher. Pass 4xx answers and redirects through. With no
cached `index.html`, return the plain network answer or its error, with no time limit.
## Why
- TICKET-044 exists because "Rehearsal rooms have poor signal". A hanging request is that case, and A leaves a blank page although everything is cached.
- It is still network-first: a working network gives the current page. The limit only sets when the ordered fallback starts.
- The fallback is safe: network answers are never cached, so the cached page always fits the cached assets (`scope.md:44`).
- A 5xx carries no current page, and `fetch` does not reject on it. Handling it costs one condition on the same path.
- Probed by the judge in Chromium: held request and stalled body give the cached page after 3.04 s, a 503 at once; a 404 and a redirect pass through.
## Rejected
- A: a weak signal can block the start without limit.
- B: a server error page would replace a complete cached app.
- D (cache first): contradicts TICKET-044.
- E (reject or 5xx, no timer): same hang as A.
- F (any `!res.ok`): would also replace 4xx answers and redirects (a navigation's redirect has status 0).
## Dissent
None on the choice. The ballots differed on two details, settled below: the limit covers the body too (skeptic), and the tests use
`context.route` (pragmatist) rather than a server of their own.
Risk to watch: a link slower than 3 s opens the previous version. Not solved: a fresh page that arrives in time but whose new
assets then load slowly, and a captive portal that answers 200.
## Implementation notes
W02, navigation branch of the worker template (`CACHE` is this version's cache name):

```js
const INDEX = 'index.html' // relative to sw.js, so it works under any base
const NAVIGATION_TIMEOUT_MS = 3000

async function navigate(request) {
  const cached = await (await caches.open(CACHE)).match(INDEX, { ignoreVary: true })
  if (!cached) return fetch(request)
  let timer
  const late = new Promise((resolve) => (timer = setTimeout(resolve, NAVIGATION_TIMEOUT_MS, cached)))
  const network = fetch(request)
    .then(async (res) => {
      if (res.status >= 500) return cached
      await res.clone().arrayBuffer() // a weak signal can also stall after the headers
      return res
    })
    .catch(() => cached)
  return Promise.race([network, late]).finally(() => clearTimeout(timer))
}
```

- Use this version's own cache, not the global `caches.match`: a waiting version may have a cache too.
- Return the original `res`. Never store a network answer, late ones included. No `AbortController`.
- Only navigations get the limit; other requests stay as TICKET-044 says.

W03, in the offline spec (`serviceWorkers: 'allow'`), once the worker controls the page:
- The navigation is never answered: `context.route` on the document URL with a handler that does nothing; reload; expect the "Guitar Map" heading.
- The navigation is answered with 503: `route.fulfill({ status: 503 })`; reload; expect the heading.
- `page.route` does not see the worker's requests, `context.route` does (probed with Playwright 1.66.1). Check in each test that the
  route was hit, or it could pass without testing anything.
- Give each case its own test and context: while one request for a URL is held, the next one for that URL waits as well.
- Wait with `expect(heading).toBeVisible({ timeout: 10_000 })`, which is above the 3 s limit. No `waitForTimeout`.
- The stalled body cannot be made with `context.route`. Do not add a server for it; the judge's probe covers it, so name it in the ticket's notes.

`docs/USER_GUIDE.md`: one sentence saying that on a very weak signal the app opens its saved copy after a few seconds.
