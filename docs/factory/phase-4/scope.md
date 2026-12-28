# Phase 4 — More chords and scales: scope

## Goal
33 chord types with musically valid shapes, six more scales, and links between chords and scales in both directions.

## In scope
- 4.1 Voicing search that knows which tones may be omitted; pruned and memoised (TICKET-037)
- 4.2 The 17 chord types, tension labels, grouped pickers (TICKET-037)
- 4.3 Common spellings of typed chord symbols (TICKET-037)
- 4.4 Six scales, grouped select, parent-scale inference unchanged (TICKET-042)
- 4.5 Diatonic sevenths with a Triads / 7ths switch (TICKET-038)
- 4.6 A scale degree to the Chord tab or its overlay (TICKET-038)
- 4.7 "Scales that fit" a chord (TICKET-038)

## Out of scope
Rootless voicings, maj13/m13, combined alterations (`7♭9♯5`); exotic scales, a scale editor, other modes of
harmonic and melodic minor; scales from other roots, ranking by style, changes to the Progression tab's
parent-scale logic or to `numeralOf` (briefs). Later phases: chord identifier, practice mode, capo, bass.

## Existing state
Nothing of the unit exists yet.
- `src/lib/theory.ts`: 12 `SCALES`, 16 `CHORDS` (`Formula & { suffix }`), `note()` builds interval labels from the
  letter step alone, `diatonicTriads()` finds the quality with an if-chain, `bassOptions()` reuses the chord's own notes.
- `src/lib/view.ts`: `voicing()` (brute force, one window) and `chordVoicings(tuning, dots, rootPc, bassPc?)`. Three
  callers: `board()`, `App.svelte` (stepper) and `chordCandidates()` in `progression.ts`. All three must pass the same
  required tones, or the stepper and the neck disagree.
- `src/lib/progression.ts`: `inferParent()` loops over every 7-note scale; `parseChord()` matches the suffix exactly
  after `dim7`, `dim`, `aug`.
- `src/App.svelte`: scale, chord and arpeggio selects list `Object.keys(...)`; degree chips, `openContent()` (the bridge)
  and a plain, non-reactive `stash`. `src/lib/Progression.svelte` uses `chordTypes` from `view.ts`.
- `src/lib/store.svelte.ts`: `parseContent` copies known fields only, so `sevenths` is lost until added there.

## Checked with a prototype (briefs' data in a copy of the source, not committed)
- All three required shapes are offered: C9 `x-3-2-3-3-3`, G13 `3-x-3-4-5-x`, C6/9 `x-3-2-2-3-3`.
- All 33 types, 17 roots, 8 preset tunings: always a shape, and none omits a non-optional tone. The fallback is never
  used there, so testing it needs a made-up tuning or a direct call.
- Every degree of all eleven 7-note scales matches exactly one `CHORDS` entry for sizes 3 and 4.
- `maj7♯5` fits no scale, so it is the natural test for "none fits". `7♯9` fits only `Diminished (half–whole)`.
- G13 on 8 strings: about 155–185 ms unpruned.

## Plan and briefs against the code
- The span pruning in TICKET-037 cannot prune anything: a search window is 5 frets, so a span is at most 4, and
  `MAX_SPAN` is 5. See Q05.
- One assertion in `view.test.ts` ("a foreign bass counts…", C/B♭ equals C7/B♭) contradicts the new filter. See Q03.
- `progression.test.ts` "an unsupported suffix parses to null" uses `C13` and `G7♯9`, which are now valid. Keep `Fm6/9`
  and replace the two. "all 16 qualities" becomes 33. No other unit test failed in the prototype.
- In octave mode the path finder stops early in some tunings; the new scales make this more common. See Q01.

## Traps found in the code
Chord data and pickers
- JavaScript lists integer-like keys first: `Object.keys(CHORDS)` gives `6, 9, 11, 13, major, …`. Group lists derived from
  it start with these; order them explicitly if that reads badly. Never rename the keys to avoid it.
- `isDiminished` in `progression.ts` tests only for interval 6, so `V7♭5/V` would be called a "secondary leading-tone
  chord". It needs the ♭3 as well.
- Tension labels belong in `chordNotes`, not in `note()`: scale labels must not change. The interval is also the ARIA
  role on the neck and the text of the bass menu, so a C9's own D reads `9` there; a foreign bass still reads `2`.
- `minorish` looks at letter step 2, so `7♯9` stays major. Keep that.

Voicing search
- `Board.omits` holds note *names*, but the brief's memo key holds pitch classes. F♯9 and G♭9 share a key and omit `C♯` and
  `D♭`. Put the names in the key, or work out `omits` outside the cache. Test it.
- Results are shared once memoised: `cells`, `ghosts` and the array must not be changed by callers.
- Ties go to the first shape found, so pruning must keep the search order.
- `view.test.ts` "every string under a barre is played" loops over all chord types and took 2.7 s of the 5 s limit with 33
  types on this machine. The new all-tunings test must stay well under the limit too.
- "Nothing complete fits here — omits …" in `App.svelte` is untrue for a shape that leaves out an optional tone.

Scales and links
- `inferParent` needs its list of nine in today's `SCALES` order: ties break by it.
- The legend in `App.svelte` hides the 7th whenever a degree is selected; with 7ths on it must be shown.
- `sevenths`: absent stays absent when parsed; a value that is not a boolean is invalid. Store "off" as absent, so an old
  favorite still equals its own backup (`viewKey` in `backup.ts`).
- `stash` is not reactive. The "disabled at 3" state must be right after a favorite or link has just been loaded.
- `App.test.ts` expects the heading "Diatonic triads" in the default view; e2e finds a chip by `/^V\s*G$/`.
- Chord slots may hold roots outside `ROOTS` (`SPELLED_ROOTS`), but a scale's root may not: see Q07.

## Smallest options taken (local, cheap to change)
- Chord groups. Triads: major, minor, dim, aug. Sevenths: maj7, min7, dom7, m7♭5, dim7, mMaj7. Sixth / sus / add: 6, m6, 6/9,
  sus2, sus4, 7sus4, 9sus4, add9, madd9. Extended: 9, maj9, m9, 11, m11, 13. Altered: maj7♯5, 7♯5, 7♭5, 7♭9, 7♯9. Shell: the three.
- Scale groups. Major modes: Ionian, Dorian, Phrygian, Lydian, Mixolydian, Locrian. Minor: natural, harmonic, melodic.
  Pentatonic and blues: four. Dominant and symmetric: the other five new scales.
- Omits hint: "This shape omits …", without the claim that nothing complete fits.
- Typed symbols: `min`/`-` and `M`/`Maj`/`Δ` work as prefixes, so `-9` and `M9` parse too. Parentheses are removed only
  around alterations and `maj7`, so `maj7 (shell)` still parses.
- Switching Triads / 7ths keeps the selected degree. The same chord may be added to the overlay twice, as with "+ Add chord".
- "Show all" closes again when the chord changes. A scale opened from a chord starts with triads.

## Constraints that apply
| Rule | Source |
|---|---|
| The briefs are settled and win over older specs (spec §7 "triads only" and §10 "deferred" are superseded) | `.claude/factory.md` |
| Copy acceptance criteria into tickets; manual checks go to Notes and `REPORT.md` | `.claude/factory.md` |
| No new runtime dependency, no backend | `.claude/factory.md`, briefs |
| `Store.version` stays 1; new stored fields optional; `SCALES` and `CHORDS` keys never renamed | `.claude/factory.md`, briefs |
| Shapes are computed from intervals and tunings, never authored | `.claude/factory.md` |
| Every note dot keeps a text and an ARIA label; nothing told by colour alone | `.claude/factory.md` |
| Key-correct spelling, no respelling pass, except where TICKET-038 maps a root into `ROOTS` | `CONTEXT.md`, TICKET-038 |
| Existing inference tests pass unedited; other test changes only for deliberate behaviour, each named | TICKET-042, briefs |
| Pure logic in Vitest without a DOM; markup through `svelte/server`; browser behaviour in Playwright with `e2e/fixtures.ts`; no retries, small suite | `.claude/factory.md`, briefs |
| Vocabulary of `CONTEXT.md`; UI, code and docs in English | `.claude/factory.md` |

## Definition of done
- All acceptance criteria of TICKET-037, TICKET-042 and TICKET-038 are met, and each brief is closed with a Resolution
  (TICKET-037's records the G13 time on 8 strings)
- `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- "Add to overlay" keeps the chords already in the Chord tab
- All quality gates pass: `npm run check && npm test && npm run test:e2e`

## Scenarios and checks
None configured (`simulation` off, `quality_checks` empty). One browser criterion: "Add to overlay" in `e2e/`.
