# Guitar Map — Context

Domain and architecture overview for this repo, per the convention in
[`docs/agents/domain.md`](docs/agents/domain.md). Read this before exploring the codebase.
Hard-to-reverse decisions are recorded as **wayfinder tickets**, not ADRs — see
[`wayfinder/TRACKER.md`](wayfinder/TRACKER.md) and the `## Decisions so far` list on each map.

The full design record — including rejected alternatives — lives in
[`wayfinder/guitar-map/spec.md`](wayfinder/guitar-map/spec.md). This file is the shorter,
living summary; the spec is the archive.

## What it is

A client-side tool that computes scale, chord, and arpeggio shapes on a guitar (or bass) neck
in any tuning, plus a tab for chord progressions, an Identify tab, where the player sets the
frets and gets the chord's name, and a Practice tab with quizzes on the notes and intervals of the neck, one of them by ear. Nothing is per-tuning authored: every shape the app offers is derived at runtime from an
interval formula and a tuning definition.

## Tech stack

- **Svelte 5** (runes: `$state`, `$derived`, `$effect`) + **TypeScript**, built with **Vite**.
- **SVG** fretboard rendering — every note is a real, focusable, ARIA-labelled element.
- **Tone.js** (`Tone.Sampler`) for audio, dynamically imported on first sound so it's not in
  the initial bundle. Recorded guitar samples under `public/samples/guitar-acoustic/` and bass
  samples under `public/samples/bass-electric/`, pitch-shifted to cover the full range. The page asks for
  a set only when a tuning of that instrument is first used.
- **Web app manifest** (`public/manifest.webmanifest`, icons in `public/icons/`), which makes the app installable, and a
  **service worker** (`sw.js`, in production only) for use offline, with no library. The build lists every file in it, and the worker
  stores them all on the first visit, both sample sets included. A page comes from the network first, and from the stored
  `index.html` if the network fails, takes over 3 s or answers with a server error; the app's other files come from the
  cache first. A new version waits until all pages of the old one are closed
  ([TICKET-044](wayfinder/tickets/044-offline-pwa.md)).
- **`localStorage`** for persistence — favorites and custom tunings under `guitar-map/v1`, and the
  last active view under `guitar-map/session`. No backend, no accounts; the build output in
  `dist/` is a static bundle deployable anywhere.
- **Vitest** for tests (`*.test.ts` files next to the modules they cover, in `src/` and `pwa/`), and **Playwright**
  (`e2e/`, Chromium, against the production build) for behaviour that needs a real browser. Only
  `e2e/offline.spec.ts` allows service workers; the other specs block them.

## Module map

| Module | Owns |
|---|---|
| `src/lib/theory.ts` | Pure music theory: scales, chords, the diatonic chords (triads or sevenths) of a 7-note scale, the scales that fit a chord, the key-correct spelling engine, tunings, whether a tuning is a guitar or a bass (`instrumentFor`), pitch ↔ MIDI ↔ Hz. No knowledge of the UI. |
| `src/lib/progression.ts` | The chord-progression model: a `Key` + ordered `Chord[]`, Roman-numeral ↔ symbol conversion, preset progressions. Builds on `theory.ts`. |
| `src/lib/identify.ts` | Names a set of notes: `identifyChord` gives the chords that fit, best first, and `identifyFrets` does the same for one fret per string in a tuning, whose notes `fretMidis` gives. `defaultFrets` gives the frets the Identify tab starts from, and `fitFrets` mutes the strings set above a given last fret. Pure; imports only `theory.ts`. |
| `src/lib/quiz.ts` | The three practice quizzes, in any tuning: `newRound` and `nextRound` make a question from an injected `rng`, never the last one again; `fretRanges` gives the ranges on offer, 0–4, 0–12 and the whole neck up to `lastFret(tuning)`, and `nextRound` keeps a player on the whole neck there when a capo changes its length; `checkAnswer` judges an answer and `answerRound` scores the first one. `answerCells` gives the right cells of "Find the interval", never the shown root. Also the labels of the note and interval buttons. Pure; imports only `theory.ts`. |
| `src/lib/transport.ts` | The timing of one lap of a progression: `planLap` gives every beat, accent and strum, how long each strum rings, and the lap duration; `commitBpm` makes a typed tempo valid. Pure; no sound. |
| `src/lib/view.ts` | Turns a `Content` selection into what the fretboard draws (`Dot`s, `Board` cells) and what audio plays. Keeps `Fretboard.svelte` dumb — it only renders what it's handed. `identifyDots` gives an Identify view the dots of its best chord match, or neutral ones. Also owns chord-voicing search (which frets are actually playable) and octave-path walking. |
| `src/lib/neck.ts` | Where a fret lies across the drawn neck: `fretX` gives the centre of its cell, `fretAt` is the inverse, and `neckWidth` the width of the drawing. A left-handed neck is mirrored here, in the geometry. Takes the last fret as an argument. Pure. |
| `src/lib/store.svelte.ts` | The `Content`/`Favorite`/`Snapshot`/`Display` types, favorites + auto-collected custom tunings in `localStorage`, the player's `Store.settings`, the last active view under its own `guitar-map/session` key, and `parseSnapshot` and `parseTuning`, which validate an untrusted view snapshot or tuning, its capo included: a window or Identify fret beyond `lastFret(tuning)` refuses the view, while a pin is kept. `collectTuning` saves custom tunings without the capo. Also words a view: `describeContent` from its content alone, `describeView` with the best chord match in front of an Identify view's frets, for favorite names and the exported title. `describeShape` gives the shape name a capo adds to the page heading, and to nothing else. |
| `src/lib/share.ts` | A view as a link: `encodeView` turns a `Snapshot` into a URL hash, `decodeView` reads one back through `parseSnapshot`, and `takeLink` reads the address bar's hash and removes it. |
| `src/lib/export.ts` | The neck as a file: `standaloneSvg` copies the drawn neck with its styles inline and a title above it, `fitTitle` shrinks or cuts a long title, `svgBlob` and `pngBlob` make the files (the PNG at 2×), `fileSlug` makes the file name, and `downloadBlob` saves any blob. |
| `src/lib/backup.ts` | The backup file: `backupText` and `backupFileName` write it, `parseBackup` reads an untrusted one, `mergeBackup` adds it to the saved favorites and custom tunings, and `importReport` words the result. |
| `src/lib/audio.svelte.ts` | Sampler playback: single note, strum (chord), a scale or arpeggio run lap by lap, and a progression lap by lap as `planLap` times it, with a synthesised metronome click, reporting each chord as its strum falls due so the highlight follows, also when the chords are switched off. Each lap is asked for as it begins, so a change is heard from the next lap. `setInstrument`, called by `App.svelte` with every tuning, chooses the guitar or the bass samples and loads each set once, after the first gesture; a run keeps one instrument for a whole lap, and its notes are dropped until that instrument's samples are ready. One run plays at a time, through its own output, so Stop cuts what playback started, while notes and chords the player clicks ring on. Pure scheduling functions are unit-tested against a stubbed sampler. |
| `src/lib/pages.ts` | The pages of the site: address, tab, title, description, heading and tagline of each, and `pageAt` and `pageOf` to find one. Pure; used by `App.svelte` and by the build. |
| `src/App.svelte` | Tab state, per-tab content stash, sidebar controls (the Identify tab's too), the tempo and loop of scale and arpeggio playback, wires `view.ts` output into `Fretboard.svelte`. |
| `src/lib/Fretboard.svelte` | Whole-neck SVG render: note dots, fret window, drag-to-select, and the SVG, PNG and Print buttons. `lefty` mirrors the neck: nut on the right, frets running left, strings in the same order. With a capo it draws a labelled bar at fret 0, the sounding names of the open strings and the inlays at their physical frets, and ends at `lastFret(tuning)`: the drawing gets shorter, and a fret stays as wide. A neck wider than its column is scrolled to the nut when it is first drawn and when `lefty` or the length changes. With the optional `onPickCell`, a click on the neck only reports its string and fret, and dragging is off. Each component's own `@media print` rules hide what does not go on paper; `app.css` sets the page and its light colours. |
| `src/lib/Progression.svelte` | The progression tab's own UI (separate from the sidebar-driven scale/chord/arpeggio tabs), with the tempo, beats-per-bar and chord-length controls and the Loop, Click, Count-in and Chords switches. |
| `src/lib/Practice.svelte` | The Practice tab, with the quizzes "Name the note", "Find the interval" and "Hear the interval": the quiz picker, the question on the neck or, for the last, played as a run that `stopSequence` cuts, the answer buttons or the string and fret selects, the settings, the score, and the timer and focus between questions. The rules are in `quiz.ts`. Its state lasts only while the tab is open, and it offers no favorites or links. |
| `src/lib/ScalesThatFit.svelte` | The "Scales that fit" list of the Chord tab (one chord) and the Arpeggio tab: what `scalesFor` in `theory.ts` returns, the first 5 until "Show all". An entry opens its scale on the Scale tab, on the chord's root taken through `menuRoot`. |
| `src/lib/ChordNames.svelte` | The chord matches of the Identify tab, under the neck: the best one large, the others as "also", each opening in the Chord tab; or what is missing for a name. On paper only the best name stays. |
| `src/lib/TuningPicker.svelte` | Preset + custom tuning selection, grouped as Guitar, Bass and Yours, the custom tuning builder, the "Capo" select and the "Left-handed neck" checkbox, here because every tab shows this component. Every change of the strings keeps the capo, through `withCapo` in `theory.ts`. |
| `src/lib/Favorites.svelte` | Save/load/rename/delete favorites panel, and "Copy link", which copies a share link to the current view. Its Export and Import buttons save and merge a backup file. |
| `pwa/precache.ts` | The pure part of the plugin in `vite.config.ts` that emits `sw.js`: `precacheList` gives the relative URLs to store, `cacheName` a name that changes with any file or the template, and `serviceWorker` fills both into the template. Runs in Node at build time, never in the app. |
| `seo/html.ts` | What the build writes for search engines: `pageHtml` fills the two marks in `index.html` with a page's head and heading, `fileOf` names its file, and `sitemap` lists the pages. Runs in Node only. |
| `pwa/sw.js` | The template of the service worker: stores the app on install, deletes its old caches and claims the open pages on activation, and answers the page's requests. `src/main.ts` registers the result. |

Data flow is one-directional: `App.svelte` holds the selection state (`content`, `tuning`,
`display`, `win`) → `view.ts` derives `Dot`s and `Board` cells (pure functions, no Svelte) →
`Fretboard.svelte` renders them and `audio.svelte.ts` plays them.

## Domain glossary

- **`Content`** — what's selected to view: a tagged union over `scale` / `chord` (1–3 slots,
  ≥2 = overlay) / `arpeggio` / `progression` / `identify`. Each of these tabs keeps its own `Content` in a stash, so
  switching tabs doesn't lose your place (bridges between tabs set a target tab's content and
  switch to it, e.g. sending a progression chord to the Chord tab). A scale degree's chord can replace
  the Chord tab's content or join its stashed slots, up to 3; with nothing stashed it comes alone,
  without the default C major ([TICKET-038](wayfinder/tickets/038-chord-scale-links.md)). A scale may also hold
  `sevenths`, which makes its diatonic chords sevenths; absent means triads. A progression may also hold a
  tempo `bpm` (40–240, default 100), a meter `beatsPerBar` (2, 3, 4 or 6, default 4) and, on each
  chord, a length `beats` (1–16, default 4 in every meter). All three are optional; an absent
  field stays absent when parsed and means its default. `identify` holds `frets`, one entry per
  string from the lowest, `null` for a muted one. Their number always equals the tuning's string
  count: `App.svelte`'s `setTuning` resets them to `defaultFrets` when the count changes, and
  `parseSnapshot` refuses a view where they differ ([TICKET-036](wayfinder/tickets/036-chord-identifier.md)).
  With the same count, `setTuning` mutes through `fitFrets` each string set above the new `lastFret(tuning)`, on screen
  or parked, and the other frets stay. A longer neck does not bring a muted string back
  ([TICKET-041](wayfinder/tickets/041-capo.md)).
- **Practice** — a tab, but not a `Content` kind. While it is open, the view of the last content tab stays
  the active `content`, which is what the session holds, so `tab` and `content.kind` differ. That is why
  `App.svelte` stashes by `content.kind`, never by `tab`. The tuning is shared: changing it on Practice makes
  a new question in the same update and keeps the score, while changing the quiz or a setting resets the score
  ([TICKET-039](wayfinder/tickets/039-practice-mode.md)).
- **Page** — an address of the site with its own HTML file. Six belong to a tab, and the address and heading follow
  every change of the tab. The home page belongs to none and brings back the last view. `how-to-use.html` and
  `privacy.html` in `public/` are plain files without the app
  ([TICKET-046](wayfinder/tickets/046-search-pages.md)).
- **`Display`** — how much of the neck to show: `position` (a 4–6 fret window), `octaves`
  (1–3 octaves up from a chosen root anchor), or `whole` (every occurrence, up to `lastFret`).
- **`Board`** — the computed `{ cells, barre, omits, ghosts }` for the current `Content` +
  `Display`: which `(string, fret)` cells get a dot, whether they're barred, which chord tones
  the voicing leaves out (`omits`: optional ones, or any after the search's fallback), and faint
  alternate-root markers in octave mode (`ghosts`).
- **`Dot`** — what a pitch class *looks like*: label, color(s), faded/outline state. `view.ts`
  separates "what a pitch class looks like" (`Dot`, from `noteMap`) from "where it appears"
  (`Board`, from `board`) — the same map of dots gets projected onto different fret ranges.
- **Capo** (`Tuning.capo`) — 1–11, absent means none. It belongs to the tuning, so every pitch and every
  saved view that embeds a tuning carries it. In code and stored views frets are *relative to the capo*: fret 0 is the
  capo. On screen they always have their number on the guitar, through `fretNumber(tuning, fret)`; `fretMidi` adds it to the open string, and `lastFret(tuning)`, `24 - capo`, is the last fret that
  shapes, paths and pins may use. The picked root is always the *sounding* one: with capo 2, an A major
  chord is held as a G shape. `midiOf` and `Tuning.strings` are about the open strings and know no capo.
  Changing it goes through `App.svelte`'s `setTuning` on every tab, which keeps the window on the same physical frets, clamped to the neck,
  resets the voicing or octave step and clears a dragged region; a plain tuning change does none of these,
  except that another string count also clears the region
  ([TICKET-041](wayfinder/tickets/041-capo.md)).
- **Instrument** (`instrumentFor(tuning)`) — `'bass'` if the highest open string, by pitch, is below G3, else
  `'guitar'`. It follows from the tuning alone, custom ones included, and is never stored; a capo does not change it.
  It groups the presets in the tuning list and chooses the samples; shapes are found the same way for both
  ([TICKET-043](wayfinder/tickets/043-bass-support.md)).
- **Shape name** — what the player holds with a capo: `G shape` for an A major chord with capo 2. Its root is
  `shapeRoot`, the sounding root minus the capo, spelled as tunings are. Chords and arpeggios get the full chord symbol,
  a single chord's slash bass included, and scales the root alone. An overlay names each chord without its bass,
  `G + D shapes`. It stands in the heading of the Scale, Chord and Arpeggio tabs,
  `A · G shape, capo 2`, and beside each chord of the progression rail; never in favorite names or exported titles, nor
  on Identify or Practice ([TICKET-041](wayfinder/tickets/041-capo.md)).
- **Voicing** — one playable fingering of a single chord, found by a pruned search over a
  5-fret window and scored by completeness, root-in-bass, and hand span/finger count. A single
  chord (not overlay, not scale/arpeggio) steps through its voicings rather than sliding a
  window. Hard requirements — the root sounds, the one-mute rule holds, one hand reaches it
  — are filters, not score; a **bass** adds one more. So do the chord's *required tones*
  (`requiredTones`): all but the `optional` intervals of its `CHORDS` entry, such as the 5th of
  `dom7`. Only if no shape on the whole neck sounds them all does the search repeat without that
  filter; `omits` names what a shape leaves out in both cases
  ([TICKET-037](wayfinder/tickets/037-more-chords.md)). `chordVoicings` remembers its last 200
  results and hands the same ones to every caller, so they are shared and must not be changed.
  Root-in-bass is a *score*; bass-in-bass is a *filter*, and the two never both apply. *One-mute rule:* played strings are adjacent, except
  that a chord with 4+ pitch classes (a foreign bass counts as one) or with no 5th also gets shapes
  with exactly one muted string between played ones, at most 4 played strings and none open.
  A barre at the lowest fret crosses neither an open string nor the mute; failing that, a
  *partial barre* may stop a run of strings above the lowest fret, ending on the highest string
  ([TICKET-032 §4](wayfinder/tickets/032-bug-fixes.md)).
- **Chord match** (`Match`) — one chord name that fits the frets of the Identify tab: a root, a type, a
  `bass` if the lowest note is not the root, and `omits: ['5']` if the perfect 5th is missing, shown as
  "(no 5th)". Matches come best first: all tones before a missing 5th, and in each the root in the bass before
  an inversion; last, a chord over a foreign bass. Ties go by the picker order of the types, then by root. The best
  match gives the dots, the exported title and the default favorite name, `C (x-3-2-0-1-0) — Standard`; the
  page heading stays the frets alone. At least 3 different notes are needed
  ([TICKET-036](wayfinder/tickets/036-chord-identifier.md)).
- **Pinned voicing** (`Chord.pin`) — a voicing the player fixed on one progression chord; the other
  chords get automatic ones from `solveChain`. A pin that no longer fits the tuning, string count
  or key (`pinFits`) is ignored and named below the neck, but never deleted, so undoing the change
  revives it. `Voicing.pinned` says whether the pin was used
  ([TICKET-032 §5](wayfinder/tickets/032-bug-fixes.md)).
- **Lap** — one pass through the progression, from its first chord to the end of its last, plus the
  count-in if it has one. Bars, and so the click's accents, are counted from the start of the lap and
  start again with each lap, even after a short last bar; strums are counted from the start of their
  chord. On the Scale and Arpeggio tabs a lap is one run through the notes drawn, in eighths. Going up
  and back down, a lap that another follows leaves out its closing note, since the next lap starts on it
  ([TICKET-033](wayfinder/tickets/033-tempo-metronome.md)).
- **Count-in** — one bar of beats before the first chord, with no strum. `planLap` numbers its beats
  0 and below, so beat 1 is always the first chord's.
- **Chord-slot root** — may be any name the spelling engine produces (`SPELLED_ROOTS`, e.g. `C♭`
  or `E𝄫`), since a chord sent from a progression keeps its spelling; the menus offer only `ROOTS`.
  A chord sent from a scale degree goes through `menuRoot`, which gives the enharmonic root in `ROOTS`
  (E♯ → F, C𝄫 → B♭).
- **Slash chord / bass** — a chord with a chosen note underneath it: `C/E`, `E♭/F`. The bass is
  stored as **semitones above the root** (`ChordSlot.bass`), not a name — a name goes stale the
  moment the root changes. It may be a chord tone (an inversion) or foreign to the chord (a
  fourth pitch class); one mechanism covers both. Only honoured for a lone chord slot, since an
  overlay has no shape for a bass to be the bottom of. Spelled off the root per
  [TICKET-030](wayfinder/tickets/030-slash-bass-spelling.md), which is why the dropdown can read
  `E♯` — it extends TICKET-002's no-respelling rule to a name the user picks.
  Marked on the neck with `Dot.badge = 'B'` rather than a colour, so a chord tone in the bass
  keeps its role colour and says both things at once (TICKET-029).
- **Spelling engine** (`theory.ts`'s `spell`/`note`) — the one non-trivial piece of pure logic:
  note names are key-correct (letter-first, then accidental), not just pitch-class-correct, so
  F♯ major spells E♯ and Cdim7's 7th spells B𝄫. Self-checked in `theory.test.ts`.
- **Parent scale** — the scale the Progression tab suggests soloing with. `inferParent` picks it from
  a fixed list of nine seven-note scales (`PARENT_SCALES`), whose order breaks ties; the other scales
  in `SCALES` are never suggested ([TICKET-042](wayfinder/tickets/042-more-scales.md)).
- **Tension label** — in a chord, the interval label of a 9th, 11th or 13th. Letter step 1 reads `9`
  if the chord has a 3rd or a 7th, step 3 reads `11` if it has a 3rd, and step 5 reads `13` if it has
  a 7th; accidentals carry over (`♯9`). So `9sus4` shows `9` and `4`, and `6/9` shows `9` and `6`.
  The rule lives in `chordNotes`, so scales and a bass foreign to the chord keep the plain number;
  roles and colours still follow the letter step ([TICKET-037](wayfinder/tickets/037-more-chords.md)).
- **Favorite** — a full, self-contained view snapshot (tuning embedded, not referenced) saved
  to `localStorage`. A capo is kept in that tuning and named after it, `A — Standard — capo 2 — frets 5–9`,
  but never enters the list of custom tunings ([TICKET-041](wayfinder/tickets/041-capo.md)).
  Progression and Identify favorites omit
  `window`/`labelMode`/`display`, since those tabs don't use them.
- **Settings** (`Store.settings`) — preferences of the player, not of a view, so favorites, the session,
  share links and backups never hold them. Optional, and absent until the player first sets one. `lefty`
  mirrors the neck on every tab; read it through `isLefty`, since stored data is unchecked. The window of
  position mode then steps in screen direction: → goes toward the nut, to the lower frets
  ([TICKET-040](wayfinder/tickets/040-left-handed.md)).
- **Share link** — a view carried whole in a URL hash: `#v1=` plus the unpadded base64url of the
  `Snapshot`'s UTF-8 JSON. A hash that is over 16 000 characters, has another prefix or fails
  `parseSnapshot` reads as `null`. At startup a link wins over the stored session; in a running tab
  it loads like a favorite. The hash is removed once read, and favorites are never touched
  ([TICKET-034](wayfinder/tickets/034-share-link.md)).
- **Backup** — a JSON file of all favorites and custom tunings, without settings or the session.
  Importing one *merges, never replaces*. A favorite whose `id` is free is added as it is. If the
  `id` is taken, it is skipped when its view (everything but `id` and name) was saved before the
  import under any `id`, and otherwise added under a new `id`. A repeat of the same `id` and view
  within the file is skipped. Tunings are matched by their strings; on a match the saved name
  wins, and a preset is never added. Unreadable entries are skipped and counted
  ([TICKET-045](wayfinder/tickets/045-backup-favorites.md)).

## Conventions this repo already follows

- Section numbers in code comments (e.g. `(§7)`) refer to `wayfinder/guitar-map/spec.md`
  section numbers, or to a `TICKET-NNN` under `wayfinder/tickets/` for anything built after
  the spec. Follow a `§N` reference back to the spec for the reasoning, not just the rule.
- Issue tracking is local markdown under `wayfinder/` — see
  [`wayfinder/TRACKER.md`](wayfinder/TRACKER.md) for the convention and
  [`wayfinder/map.md`](wayfinder/map.md) / [`map-002.md`](wayfinder/map-002.md) for the maps.
