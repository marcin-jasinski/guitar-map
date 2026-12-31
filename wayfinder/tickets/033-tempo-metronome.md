---
id: TICKET-033
title: Tempo, metronome and chord lengths for progressions
label: wayfinder:task
status: closed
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

- [x] `planLap` tests: 100 BPM × 4 beats lasts 2.4 s per chord; an 8-beat chord in 4/4 is strummed
      twice; a 3-beat bar accents beats 1, 4, 7; count-in adds one bar with no strum
- [x] No `setTimeout` is left in progression playback
- [x] Favorites carry tempo, meter and lengths; favorites without them use the defaults
- [x] If `parseSnapshot` (TICKET-032) exists, it validates the new fields
- [x] Existing `audio.test.ts` timings are unchanged

### Proven in the browser (`e2e/`)

- [x] Recorded start times are evenly spaced across a lap boundary, and a tempo change applies from
      the next lap. The click is synthesised, so extend the recorder in `e2e/fixtures.ts` to see it
- [x] The highlighted chord follows the sound, and Stop silences pending clicks and strums
- [x] *Chords* off with *Click* on works as a plain metronome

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

- [x] Every acceptance criterion above is met and proven by a test or a command
- [x] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [x] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [x] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`

## Resolution

Progressions, scales and arpeggios play in time and can loop, in seven commits (factory run Phase 3, tickets
P3-01 to P3-07).

**What changed**

- **Data** `Chord.beats`, and `bpm` and `beatsPerBar` on the progression, are optional and validated by
  `parseSnapshot`. Favorites, links and backups carry them; views without them use the defaults.
- **Timing** `src/lib/transport.ts` has the pure `planLap`, and `commitBpm`, which rounds and clamps a typed tempo.
- **Playback** Progressions play through `Tone.Transport`, lap by lap, and the highlighted chord follows
  through `Tone.getDraw()`. The click is synthesised.
- **Progression tab** BPM, beats per bar and a length for each chord; *Click*, *Count-in* and *Chords* switches.
- **Scale and Arpeggio tabs** One BPM control and one loop toggle, shared by both tabs and session-only.
- **Stop** Playback has its own output, so Stop, a tab change and loading a view cut what is still sounding.

The default pace of a progression changed from 1.2 s to 2.4 s per chord (4 beats at 100 BPM), as this brief asks.

**Decisions taken** (full text in `docs/factory/phase-3/decisions/`)

- **D01** Stop cancels what is pending and fades what playback has started, in about 40 ms. Notes and
  chords the player clicks ring on.
- **D02** With *Chords* off, the highlighted chord still moves through the progression.
- **D03** *Click* and *Chords* act from the next beat or strum; *Count-in* is read at Play.
- **D04** Each lap of a scale or arpeggio loop reads the notes, the tuning, ↑↓ and the BPM again, so a
  change is heard from the next lap. The loop toggle is read at the end of each lap.
- **D05** Where two ↑↓ laps meet the lowest note is played once; the final lap still ends on its first note.
- A run that ends by itself is not cut: its last note rings out.
- Enter commits a typed BPM, as leaving the field does. Text without a number returns to the last tempo.
- The click is 1000 Hz, and 1500 Hz on beat 1, so the accent is told by pitch.
- The Scale and Arpeggio tabs have a BPM number field without a slider.

**Existing tests changed on purpose**

- `e2e/app.spec.ts`: "a refresh brings back a progression that was shortened while it played" loads the audio
  first and plays at 240 BPM, since a default lap now takes 9.6 s. It also checks that the edit is heard from
  the next lap only.
- `e2e/share.spec.ts`: "a link opened over a playing progression stops it and clears the region" loads the
  audio first, since Play now does nothing without samples.
- `backup.test.ts`: the counts went from 5 to 6 added and from 7 to 8 already here, because the sample store
  gained a favorite with the new fields.
- `share.test.ts`: the sample for the longest link gained the new fields; its size limit is unchanged.

**Known limits**

- Playback runs about 0.1 s ahead of the sound, so a change or switch made in the last 0.1 s before its
  moment acts one step later.
- With ↑↓, switching loop on while the very last note sounds does not start another lap.

**Manual checks still open**

- By ear: looping has no audible gap, and click, chords and highlight feel together.
