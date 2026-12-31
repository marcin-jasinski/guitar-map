---
lens: holistic
ticket: phase-7 (ccc9d8f..0eaf67f)
verdict: approve
---
- id: H1
  severity: minor
  confidence: 0.5
  location: pwa/sw.js:48
  claim: In the first tab opened after a deployment that changed the `tone` chunk, going offline before the first sound leaves that tab silent, although the new chunk is already stored.
  evidence: By code trace, not reproduced. The old worker controls the tab, but navigation is network-first (D02), so the page is the new one and asks for the new `assets/esm-<hash>.js`. The new worker has installed and waits, with that chunk in its own cache. `cacheFirst` looks only in the old version's `CACHE`, misses and calls `fetch`, which fails offline; `ensureLoaded` in src/lib/audio.svelte.ts keeps the rejected promise, so the tab stays silent until a reload, which then opens the old stored version and plays. Narrow, because the chunk has a content hash and imports nothing from the app, so it changes only with a new Tone.js or build tool. D01 and D02 give the reason for the own-cache lookup only for index.html; the Resolution's "Known limits" does not name this case.
  fix: In `cacheFirst`, after the own cache misses, try `caches.match(request, { ignoreVary: true })` before `fetch`, leaving `navigate` as it is; or add the case to "Known limits" in wayfinder/tickets/044-offline-pwa.md.
