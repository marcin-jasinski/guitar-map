---
id: TICKET-032
title: Bug fixes — string numbers, stale selection, lost session, voicings, stale pins
label: wayfinder:task
status: closed
assignee: null
blocked_by: []
map: null
---

Five independent defects, one ticket. Fix all of them.

## 1. String numbers disagree

`Fretboard.svelte` numbers strings the way guitarists do (high e = 1). `TuningPicker.svelte` still
uses `index + 1`, so low E is "string 1" there.

**Fix:** number the picker's rows `tuning.strings.length - index`, in the visible number and in all
three `aria-label`s. Row order (highest first) does not change. Correct the stale comment, and the
two tests in `TuningPicker.test.ts` that pin the old numbering.

## 2. Loading a favorite keeps the old neck selection

`loadFavorite()` in `App.svelte` leaves `selection` set, so the loaded view is clipped by an
unrelated box. The Progression tab holds its own `selection` with the same problem.

**Fix:** clear the selection on every favorite load, on both paths. Stop any running playback too.

## 3. A page refresh loses the current view

**Fix:** persist the view and restore it on startup.

- Add `parseSnapshot(raw: unknown): Snapshot | null` to `store.svelte.ts`, where
  `Snapshot = Omit<Favorite, 'id' | 'name'>`. It validates everything: 4–8 strings, known note names
  and octaves 0–8, known roots, scales, chord types and qualities, 1–3 chord slots, bass 0–11, at
  most `PROG_CAP` chords, degrees 1–7, `step` within range, window width 4–6 and inside the neck,
  valid label mode and display. Anything invalid returns `null`; it never throws. TICKET-034 and
  TICKET-045 reuse it on untrusted input.
- Store the active snapshot under its own key, `guitar-map/session`, debounced by about 300 ms.
  Do not put it in `Store`.
- On startup use it if it parses, else today's defaults. Only the active tab is restored.
- Storage may be missing (server render, private mode): guard reads and writes as `load()` does.
- `App.test.ts` must still render the default view.

## 4. The voicing search misses standard shapes

In `view.ts`, `voicing()` rejects any interior muted string, and `fingering()` only sees a barre at
the lowest fret. So the G7 shell `3-x-3-4-x-x` and C9-type `x-3-2-3-3-3` can never appear.

**Fix (prototyped; all 115 existing tests passed):**

- *Partial barre.* Where `fingering()` today returns "no barre" for a shape with fretted notes, look
  at the run of adjacent strings that ends on the **instrument's highest string**, all at the same
  fret. If the run is 2+ strings **and its fret is above the shape's lowest fretted fret**, it costs
  one finger, and is returned as the `barre`. Both conditions are essential. Without the second, F
  major degrades from `1-3-3-2-1-1` to `1-0-3-2-1-1`. If the run may end on any played string, the
  C barre chord `x-3-5-5-5-3` is replaced by `x-3-5-5-5-x`, and no existing test notices.
- *One interior mute.* For each window, `chordVoicings()` runs a second search beside the current
  one, allowing shapes with **exactly one** muted string between played ones, **at most 4** played
  strings and **no open strings**. Keep both winners, deduplicated, in window order. Run it only if
  the chord has 4+ pitch classes or has no 5th (no pitch class 6, 7 or 8 semitones above the root),
  so plain triads do not fill up with near-duplicates.
- Two muted strings between played ones stay disallowed.

## 5. A pinned progression voicing survives changes that make it wrong

`solveChain()` trusts `Chord.pin` blindly. Changing the tuning, or switching major/minor, leaves a
pin that no longer plays the chord, or has the wrong number of strings.

**Fix:** treat a pin as absent unless its length equals the string count, every fret is `null` or on
the neck, and its sounded pitch classes are all chord tones including the root. Return
`pinned: false` for such a chord. Do not delete the pin: going back to the old tuning revives it.
Below the neck, show a soft note naming the chords whose pin is currently ignored. Transposition in
`changeRoot` stays as it is.

## Acceptance criteria

- [x] In standard tuning the picker labels low E "String 6" and high E "String 1"; a 7-string's
      lowest is "String 7"
- [x] `parseSnapshot` round-trips a snapshot of each content kind, and returns `null` (tested) for
      garbage, an unknown scale, 3 strings, 9 strings, an out-of-range window and a bad chord slot
- [x] After a refresh the last active view is back; corrupt session data falls back to defaults
- [x] Standard tuning, `dom7 shell` on G: the shapes include `3-x-3-4-x-x`
- [x] A test shows `x-3-2-3-3-3` counts as 3 fingers with a partial barre at fret 3
- [x] F major still offers `1-3-3-2-1-1` and C major `x-3-5-5-5-3` (add a test for the latter), and
      C major has no shape with an interior mute
- [x] The test "played strings are adjacent" is narrowed to triads, and a new one pins the
      one-mute rule for 7th chords
- [x] A stale pin (tuning change, string-count change, tonality change) is ignored and reported,
      and works again when the change is reverted

### Proven in the browser (`e2e/`)

- [x] Loading a favorite with a selection active shows the complete saved view, on all tabs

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

All five defects are fixed, in five commits (factory run Phase 1, tickets P1-01 to P1-05).

**What changed**

- **§1** The tuning picker numbers strings from the highest, in the visible number and all three labels.
- **§2** Loading a favorite clears the dragged region and stops playback, from the favorites panel and
  from the Progression tab's Saved group.
- **§3** `parseSnapshot` validates an untrusted view. The active view is saved under
  `guitar-map/session` about 300 ms after a change and restored on startup; invalid data gives the defaults.
- **§4** The voicing search finds partial barres and shapes with one muted inner string, such as
  `x-3-2-3-3-3` and the G7 shell `3-x-3-4-x-x`.
- **§5** `pinFits` in `progression.ts` decides whether a pin still plays its chord. `solveChain` treats one
  that doesn't as absent, and a soft note below the neck names the chord. The pin itself is kept.

**Decisions taken** (full text in `docs/factory/phase-1/decisions/`)

- **D01** A chord slot's root may be any name the spelling engine produces, because a chord sent from a
  progression keeps its spelling. Every other root and tuning note must be in `ROOTS`.
- **D02** A muted inner string blocks a barre at the lowest fret exactly as an open one does; the
  partial-barre rule is tried next.
- **D03** A foreign bass counts as a pitch class when deciding whether to search for one-mute shapes, so
  C/D gets them and C/E does not.
- `parseSnapshot` checks only that a pin is well formed, not that it fits, so a stale pin survives a refresh.

**Consequence for old favorites.** A chord favorite stores the *index* of its shape, and new shapes are
added in neck order. An old favorite of a 7th or shell chord still loads, but can open on another shape
of the same chord: G7's third shape was `x-x-5-7-6-7` and is now `3-5-3-4-3-3`. Triads with a 5th get no
one-mute shapes.

**Existing tests changed on purpose**

- `TuningPicker.test.ts`: "numbering still counts up from the lowest string, matching the fretboard" is now
  "strings are numbered from the highest, matching the fretboard", and "a seven-string tuning lists all
  seven" expects 1 to 7 from the top row. §1 reverses the numbering they pinned.
- `e2e/app.spec.ts`: "a favorite survives a refresh and restores its view" now changes the view after the
  reload, since the restored session would otherwise make loading the favorite prove nothing (§3).
- `view.test.ts`: "played strings are adjacent, with no muted string in the middle" is narrowed to triads (§4).
- `progression.test.ts`: "a pin is a fixed column — the chain honours it and echoes pinned" pinned
  `x-x-10-9-8-8` on G7. That sounds C E G C, so §5 ignores it; the pin is now `x-x-9-10-8-10`, a real G7.

**Known limits**

- A change made less than about 300 ms before a refresh may be lost.
- Two browser tabs share one session; the last one to change wins.

**Manual checks still open:** none; this brief lists none.
