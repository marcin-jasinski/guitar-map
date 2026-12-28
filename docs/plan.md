---
format: dark-factory-plan/1
unit_kind: phase
---
# Guitar Map — implementation plan

One phase is one `/dark-factory:run`. The behaviour, decisions and acceptance criteria live in the
briefs under `wayfinder/tickets/`; this plan only sets scope and order. There is no
`dark-factory-spec/1` document: the briefs are the specification.

## [ ] Phase 1 — Bug fixes
**Kind:** feature
**Depends on:** —
**Goal:** The five known defects are gone: string numbers agree, a loaded favorite is never clipped, a refresh keeps the view, standard shapes such as `3-x-3-4-x-x` are found, and stale pins are ignored.

**Briefs:** read each one in full before planning; what they decide is settled by the project
owner, so classify it as `answered` and cite the brief. Copy their acceptance criteria into the tickets.

- `wayfinder/tickets/032-bug-fixes.md`

### Tasks
- [ ] 1.1 Number strings from the high string in the tuning picker (§1) — TICKET-032
- [ ] 1.2 Clear the neck selection and stop playback when a favorite loads (§2) — TICKET-032
- [ ] 1.3 Add `parseSnapshot` and restore the last view after a refresh (§3) — TICKET-032
- [ ] 1.4 Find partial-barre and one-interior-mute voicings (§4) — TICKET-032
- [ ] 1.5 Ignore and report pinned voicings that no longer fit (§5) — TICKET-032

### Done when
- [ ] All acceptance criteria of TICKET-032 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] A favorite loaded over an active selection shows the whole saved view on every tab (manual)

## [ ] Phase 2 — Share, export and back up
**Kind:** feature
**Depends on:** Phase 1
**Goal:** A view can be sent as a link, saved as an image or printed, and favorites can be moved between devices.

**Briefs:** read each one in full before planning; what they decide is settled by the project
owner, so classify it as `answered` and cite the brief. Copy their acceptance criteria into the tickets.

- `wayfinder/tickets/034-share-link.md`
- `wayfinder/tickets/035-export-diagram.md`
- `wayfinder/tickets/045-backup-favorites.md`

### Tasks
- [ ] 2.1 Encode and decode a view as a URL hash, with tests — TICKET-034
- [ ] 2.2 Add "Copy link" and open links at startup and on `hashchange` — TICKET-034
- [ ] 2.3 Export the neck as standalone SVG and 2× PNG — TICKET-035
- [ ] 2.4 Add the print stylesheet and Print button — TICKET-035
- [ ] 2.5 Parse and merge backup files, with tests — TICKET-045
- [ ] 2.6 Add Export and Import to the favorites panel — TICKET-045

### Done when
- [ ] All acceptance criteria of TICKET-034, TICKET-035, TICKET-045 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] A copied link opens the same view in another browser and leaves favorites unchanged (manual)
- [ ] Exported SVG and PNG look like the neck on screen, in light and dark theme (manual)
- [ ] The printed page holds only heading, neck, legend and notes (manual)

## [ ] Phase 3 — Tempo and metronome
**Kind:** feature
**Depends on:** —
**Goal:** A progression plays in time at a chosen tempo, meter and chord length, with an optional click and count-in.

**Briefs:** read each one in full before planning; what they decide is settled by the project
owner, so classify it as `answered` and cite the brief. Copy their acceptance criteria into the tickets.

- `wayfinder/tickets/033-tempo-metronome.md`

### Tasks
- [ ] 3.1 Add tempo, meter and beats to the progression data, and the pure `planLap` — TICKET-033
- [ ] 3.2 Play progressions and the click through `Tone.Transport` — TICKET-033
- [ ] 3.3 Add the tempo, meter, click, count-in and beats controls — TICKET-033
- [ ] 3.4 Add tempo and loop to scale and arpeggio playback — TICKET-033

### Done when
- [ ] All acceptance criteria of TICKET-033 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] Looping has no gap, the highlighted chord follows the sound, and Stop silences everything (manual)
- [ ] With chords off and click on it works as a plain metronome (manual)

## [ ] Phase 4 — More chords and scales
**Kind:** feature
**Depends on:** Phase 1
**Goal:** 33 chord types with musically valid shapes, six more scales, and links between chords and scales in both directions.

**Briefs:** read each one in full before planning; what they decide is settled by the project
owner, so classify it as `answered` and cite the brief. Copy their acceptance criteria into the tickets.

- `wayfinder/tickets/037-more-chords.md`
- `wayfinder/tickets/042-more-scales.md`
- `wayfinder/tickets/038-chord-scale-links.md`

### Tasks
- [ ] 4.1 Let the voicing search know which tones may be omitted; prune and memoise it — TICKET-037
- [ ] 4.2 Add the 17 chord types, tension labels and grouped pickers — TICKET-037
- [ ] 4.3 Accept common spellings of typed chord symbols — TICKET-037
- [ ] 4.4 Add six scales without changing parent-scale inference — TICKET-042
- [ ] 4.5 Generalise diatonic triads to sevenths, with the Triads / 7ths switch — TICKET-038
- [ ] 4.6 Open a scale degree in the Chord tab or add it to the overlay — TICKET-038
- [ ] 4.7 List the scales that fit a chord — TICKET-038

### Done when
- [ ] All acceptance criteria of TICKET-037, TICKET-042, TICKET-038 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] "Add to overlay" keeps the chords already in the Chord tab (manual)

## [ ] Phase 5 — Identify and practise
**Kind:** feature
**Depends on:** Phase 1
**Goal:** Frets entered on the neck get a chord name, and three quizzes train the fretboard and the ear.

**Briefs:** read each one in full before planning; what they decide is settled by the project
owner, so classify it as `answered` and cite the brief. Copy their acceptance criteria into the tickets.

- `wayfinder/tickets/036-chord-identifier.md`
- `wayfinder/tickets/039-practice-mode.md`

### Tasks
- [ ] 5.1 Name a set of notes: `identifyChord`, with tests — TICKET-036
- [ ] 5.2 Add the Identify tab, its content kind and `onPickCell` on the fretboard — TICKET-036
- [ ] 5.3 Add the pure quiz generator and scoring — TICKET-039
- [ ] 5.4 Add the Practice tab with its three quizzes — TICKET-039

### Done when
- [ ] All acceptance criteria of TICKET-036, TICKET-039 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] Identify and all three quizzes can be used from the keyboard alone (manual)
- [ ] Going to Practice and back leaves the other tabs untouched (manual)

## [ ] Phase 6 — Every player and instrument
**Kind:** feature
**Depends on:** Phase 1
**Goal:** Left-handed players, capo users and bassists get a correct neck, correct names and correct sound.

**Briefs:** read each one in full before planning; what they decide is settled by the project
owner, so classify it as `answered` and cite the brief. Copy their acceptance criteria into the tickets.

- `wayfinder/tickets/040-left-handed.md`
- `wayfinder/tickets/041-capo.md`
- `wayfinder/tickets/043-bass-support.md`

### Tasks
- [ ] 6.1 Mirror the fretboard geometry for left-handed players — TICKET-040
- [ ] 6.2 Add the left-handed setting and screen-direction stepping — TICKET-040
- [ ] 6.3 Put the capo on the tuning and limit every search to `lastFret` — TICKET-041
- [ ] 6.4 Add the capo control, neck bar and shape names — TICKET-041
- [ ] 6.5 Add bass tunings and `instrumentFor` — TICKET-043
- [ ] 6.6 Load licensed bass samples when a bass tuning is first used — TICKET-043

### Done when
- [ ] All acceptance criteria of TICKET-040, TICKET-041, TICKET-043 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] Clicking and dragging hit the right cell in both orientations, and the setting survives a refresh (manual)
- [ ] The licence of the bass samples is confirmed at its source, or the documented fallback is in place (manual)
- [ ] No bass sample is requested while only guitar tunings are used (manual)

## [ ] Phase 7 — Offline
**Kind:** feature
**Depends on:** —
**Goal:** After one online visit the app is installable and plays with no network.

**Briefs:** read each one in full before planning; what they decide is settled by the project
owner, so classify it as `answered` and cite the brief. Copy their acceptance criteria into the tickets.

- `wayfinder/tickets/044-offline-pwa.md`

### Tasks
- [ ] 7.1 Add the web app manifest and icons — TICKET-044
- [ ] 7.2 Generate the precaching service worker at build time and register it in production — TICKET-044

### Done when
- [ ] All acceptance criteria of TICKET-044 are met, and each brief is closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] With `npm run preview`, after one visit, the page loads and plays notes with the network off (manual)
- [ ] `npm run dev` registers no service worker (manual)
