---
lens: holistic
ticket: phase-3
verdict: changes
---
- id: H1
  severity: major
  confidence: 0.9
  location: src/App.svelte:240
  claim: While a progression of 1-beat chords loops above 200 BPM, the session is never saved, so every edit made during playback is lost on a refresh.
  evidence: |
    The session effect restarts its 300 ms timer whenever the snapshot changes, and the snapshot includes `content.step`.
    Playback writes `prog.step` at every chord change (src/lib/Progression.svelte:165). Before this phase that was every
    1200 ms, so the timer always ran out. Tempo (P3-05) and chord lengths (P3-05) now allow a change every 60/bpm s: 250 ms at 240 BPM.
    Reproduced on a production build in Chromium: default progression, all four chords at 1 beat, 240 BPM, loop on, Play,
    then key root C -> D. `guitar-map/session` still held root C after 1, 2, 3 and 4 s, and got D only after Stop.
    The same steps at 120 BPM saved the new root within 1 s. docs/USER_GUIDE.md "The four tabs" promises that
    "Refreshing the page brings back the view you were on". Needs two or more chords, all of 1 beat, above 200 BPM.
  fix: Do not restart a pending timer; keep the latest view and save that when the timer fires (for example `pending = view; timer ??= setTimeout(() => { timer = undefined; saveSession(pending); }, 300)`, with no per-run cleanup). Add a browser test that edits during such a loop and reads the stored session before Stop.
- id: H2
  severity: nit
  confidence: 0.6
  location: src/lib/audio.svelte.ts:6
  claim: The module header still says "The three exports stay synchronous-looking and fire-and-forget", but there are now four such playback calls.
  evidence: P3-04 added `playProgression` beside `playNote`, `strum` and `playSequence`; the header was left as it was before the phase.
  fix: Say "The playback exports" instead of "The three exports".
