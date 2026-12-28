---
id: TICKET-033
title: Tempo, metronome and chord lengths for progressions
label: wayfinder:task
status: open
assignee: null
blocked_by: []
map: null
---

Turn "Play progression" into something to practise over. Today `Progression.svelte` strums each
chord once, a fixed 1200 ms apart, using `setTimeout`.

## What to build

**Data**, all optional so old favorites load:

- `Chord.beats?: number`, integer 1–16, default 4.
- On the progression content: `bpm?: number`, integer 40–240, default 100; and
  `beatsPerBar?: 2 | 3 | 4 | 6`, default 4.

**Controls on the Progression tab**, near Play: BPM (number input plus slider), beats per bar, and
toggles for *Click*, *Count-in* (one bar, first lap only) and *Chords* (off leaves only the click).
The three toggles are session-only, defaulting to off, off and on. In edit mode each chord gets a
"beats" select. The rail shows the length only when it is not 4.

**Playback:**

- Add pure `planLap({ chords, bpm, beatsPerBar, countIn })` to a new `src/lib/transport.ts`. It
  returns the timed events of one lap (`time`, `beat`, `accent`, and `chord` index where a strum
  falls) plus the lap duration. All timing tests go here.
- A chord is strummed when it starts, and again every `beatsPerBar` beats while it lasts. Bars are
  counted from the start of the lap; the click is accented on beat 1 of each bar.
- Schedule through `Tone.Transport` in `audio.svelte.ts`, not `setTimeout`. Update the visible step
  through `Tone.getDraw()`, so it stays in time with the sound.
- A strum rings until the next strum or the end of its chord, capped at 4 s. Add an optional
  duration to `scheduleStrum`; its default stays 1.4 s.
- The click is synthesised with Tone, with no new audio file.
- Changes to chords, tempo or voicing apply from the next lap. ⟳ keeps its meaning.
- There is one Transport and one owner: starting a scale run or a progression stops the other.
  Leaving the tab, or loading a favorite, stops playback. Play pressed before the samples are ready
  does nothing, as today.

**Scale and Arpeggio tabs:** add a BPM control (40–240, default 100, session-only) and a loop
toggle. Notes are eighths: `gap = 30 / bpm`, which at 100 BPM is exactly today's 0.3 s.

## Out of scope

Drums, bass lines, strumming patterns, swing, tap tempo, chords starting off the beat.

## Acceptance criteria

- [ ] `planLap` tests: 100 BPM × 4 beats lasts 2.4 s per chord; an 8-beat chord in 4/4 is strummed
      twice; a 3-beat bar accents beats 1, 4, 7; count-in adds one bar with no strum
- [ ] No `setTimeout` is left in progression playback
- [ ] Favorites carry tempo, meter and lengths; favorites without them use the defaults
- [ ] If `parseSnapshot` (TICKET-032) exists, it validates the new fields
- [ ] Existing `audio.test.ts` timings are unchanged

### Proven in the browser (`e2e/`)

- [ ] Recorded start times are evenly spaced across a lap boundary, and a tempo change applies from
      the next lap. The click is synthesised, so extend the recorder in `e2e/fixtures.ts` to see it
- [ ] The highlighted chord follows the sound, and Stop silences pending clicks and strums
- [ ] *Chords* off with *Click* on works as a plain metronome

## Manual checks

- [ ] By ear: looping has no audible gap, and click, chords and highlight feel together

## Working rules (unattended run)

- The decisions above are settled by the project owner: treat them as already answered, do not
  reopen them. A local choice the ticket leaves open: take the smallest option and note it. A
  load-bearing one: use the factory's decision protocol, not a guess.
- Stay inside this ticket's scope. No new runtime dependency, no backend, UI copy in English.
- Old data must keep loading: `Store.version` stays `1`, new stored fields are optional.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and
  name each one in the notes; an unexplained test change counts as weakening.
- Put logic in pure functions with Vitest tests beside the module (`src/lib/*.test.ts`);
  components' markup through `svelte/server` `render`. What needs a real browser gets a Playwright
  test under `e2e/`, using `e2e/fixtures.ts`.
- "Manual checks", where present, are for a human. Implement the behaviour, but do not tick them and
  do not fail or park the work because they have no automated test.

## Done when

- [ ] Every acceptance criterion above is met and proven by a test or a command
- [ ] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [ ] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [ ] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`
