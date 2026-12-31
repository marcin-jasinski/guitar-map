# Phase 5 — Identify and practise: scope

## Goal
Frets entered on the neck get a chord name, and three quizzes train the fretboard and the ear.

## In scope
- 5.1 Pure `identifyChord()` in `src/lib/identify.ts` (TICKET-036)
- 5.2 Identify tab, `identify` content kind, `onPickCell` on the fretboard (TICKET-036)
- 5.3 Pure quiz generator and scoring in `src/lib/quiz.ts` (TICKET-039)
- 5.4 Practice tab with three quizzes, `Practice.svelte` (TICKET-039)
- Finding H2 of phase 4: `openContent` resets the step. **This unit handles it**, as a small item under 5.2, because the
  new "Open in Chord tab" links go through that function. It also corrects the older links between tabs. See Q05.

## Out of scope
Microphone input, spaced repetition, long-term statistics, chord-quality or timed quizzes (TICKET-039).
Opening the Chord tab on the very shape that was identified: TICKET-036 asks only for `openContent`.
Later phases: left-handed neck, capo, bass samples, offline. The other deferred findings of phase 4 (P4-03 C1 and C2, P4-06 S1).

## Existing state
Nothing of the unit exists yet: no `identify.ts`, `quiz.ts`, `Practice.svelte`, `onPickCell` or `identify` kind. To build on:
- `src/App.svelte`: `Tab = Content['kind']`, `TABS`, `DEFAULT_CONTENT` (static), `stash`, `switchTab`, `openContent`, `loadView`,
  `snapshot`. The sidebar's last `{:else}` branch is the Chord tab, so a new kind falls into it unless it gets its own.
- `src/lib/Fretboard.svelte`: `cellAt()`, drag handlers, `onCenter` on fret zones, `onPlayNote` on dots, dot labels built from
  `dot.name` and `dot.role`, and a `muted` prop that draws × at the nut.
- `src/lib/store.svelte.ts`: `Content`, `describeContent`, `favoriteName`, `parseContent`; `parsePin` already checks a fret list.
- `src/lib/view.ts`: `noteMap`, `board`, `contentRoot`, `effectiveLabelMode`. A match has the form of a `ChordSlot`, so `noteMap` on
  a one-slot chord gives its names, role colours and bass badge.
- `src/lib/theory.ts`: `CHORDS` with `group` (`'Shell'` marks the shells), `CHORD_GROUPS`, `chordSymbol`, `bassOptions`.
  `pitchFromMidi(m).note` already spells the 12 names as the brief lists them.
- `src/lib/audio.svelte.ts`: `strum`; `playSequence`, whose sound `stopSequence` cuts; `playNote`, whose sound it does not (Q08).
- `voicingReadout()` in `progression.ts` writes frets as `x-3-2-0-1-0`.

## Checked with a prototype (the brief's rules on the current `CHORDS`, not committed)
- Every example of TICKET-036 gives the expected first name. C E G A gives C6, then Am7/C; F below C E G gives C/F.
- `x-3-2-0-1-0` is C in standard tuning and C9 in DADGAD, so the DADGAD criterion can be met.
- C E G♯ gives C+, E+/B♯, A♭+/C. C°7 gives C°7, E♭°7/D𝄫, F♯°7/C, A°7/C and, over a foreign bass, E♭°/C. The odd bass names are
  the existing spelling rule (TICKET-030), not a defect.
- Over all sets of 3 to 6 pitch classes with each note as the only bass note, no set gives more than 6 names. The limit still has to be coded.

## Plan and briefs against the code
- "Ties go by `CHORDS` order" has two readings, since JavaScript lists the keys `6`, `9`, `11`, `13` first. See Q02.
- `describeContent` and `contentRoot` get only the content, but an identified chord also depends on the tuning. See Q01.
- `docs/USER_GUIDE.md` ("The four tabs", "above the neck on every tab") and `README.md` ("Four tabs") become wrong.

## Traps found in the code
Tabs and shared state
- `selection`, `win` and `display` are shared by all tabs. A region dragged on the Scale tab would clip the Identify neck, so ignore
  it there and keep it for its own tab.
- `←` and `→` call `nudge()` whatever the tab. On Practice and Identify they would move the window of the Scale tab without
  a sign of it, which breaks "leaves the other tabs untouched". Switch them off there.
- `tab` and `content.kind` differ while Practice is open. `stash[tab] = content` in `switchTab`, `openContent` and `loadView` has to park by
  `content.kind`; returning to the tab whose content is still active must not reset it. A link opened on Practice has to leave it (Q07).
- The page body branches on `content.kind === 'progression'` first; Practice has to be tested before it.
- A tuning change can remove strings that a fret list or a question still names, and `fretMidi` throws for a missing string. Fit the
  data before it is drawn; an `$effect` runs too late. The Identify content may be parked, or lie under Practice, at that moment (Q06).
Fretboard
- With `onPickCell` set, one click must give one report: not also `onCenter` or `onPlayNote`. Dots answer to Enter and Space too (Q09).
- `cellAt()` clamps, so a click on the margin counts as the nearest cell.
- With dragging off, "Drag across the neck to show only that part of it." is untrue and has to go.
- The label of a dot is built from its name and interval. The `?` dot needs a label of its own, and playing it on a click would give the
  answer away by ear. The exported title must not hold the answer either.
Practice keys and timers
- An answer button that has the focus turns Enter into a click. The same key press must not also trigger Next.
- When Next or a question disappears, the focus must land on a useful control, or the keyboard user starts from the top of the page.
- `R` must be ignored in selects and inputs, as the arrows are, and with Ctrl or Cmd, which reload the page.
- Clear the 700 ms timer on a quiz, setting or tuning change and on leaving the tab.

## Smallest options taken (local, cheap to change)
- Tabs in the order scale, chord, arpeggio, progression, identify, practice.
- Identify dots always show note names, as the brief says, so the tab has no Labels or Show section. Its snapshot therefore omits
  `window`, `labelMode` and `display`, as the progression's does, and its favorite name has no fret range.
- Setting a fret makes no sound; Play strums. Play is off when every string is muted. "Clear" mutes every string.
- A match without its 5th says so beside its name, for example "G7 (no 5th)".
- The natural-notes switch shows only in quiz 1. Settings and score live in the component, so leaving the tab resets them.
- A tuning change starts a new question and keeps the score: the brief resets it only on a quiz or setting change.
- A question is the same as the last one if it has the same cell (quiz 1), root cell and interval (quiz 2) or two pitches (quiz 3).
- Quiz 3 picks two notes that both lie in the fret range, so that a wrong answer can be shown on the neck.
- Notes asked for before the samples have loaded are dropped, as everywhere; "Loading guitar sounds…" shows, and Replay plays them.

## Constraints that apply
| Rule | Source |
|---|---|
| The briefs are settled and win over older specs | `.claude/factory.md` |
| Copy acceptance criteria into tickets; manual checks go to Notes and `REPORT.md` (these two briefs list none) | `.claude/factory.md` |
| No new runtime dependency, no backend | `.claude/factory.md`, briefs |
| `Store.version` stays 1; saved data keeps loading; `CHORDS` keys never renamed | `.claude/factory.md`, briefs |
| Every note dot keeps a text and an ARIA label; nothing told by colour alone | `.claude/factory.md` |
| Practice is not a `Content` kind, is not stored as the session and offers no Favorites or link | TICKET-039 |
| Adding a `CHORDS` entry needs no change in `identify.ts`: find shells by their group, not by name | TICKET-036 |
| `parseSnapshot` returns `null` if any part is invalid, and never throws | TICKET-032 §3, `src/lib/store.svelte.ts` |
| Stop cuts what playback started; notes and chords the player clicks ring on | phase 3 D01, `CONTEXT.md` |
| Existing tests change only for deliberate behaviour, each one named | briefs |
| Pure logic in Vitest without a DOM; markup through `svelte/server`; browser behaviour in Playwright with `e2e/fixtures.ts`; wait on conditions, no retries, small suite | `.claude/factory.md`, briefs |
| Vocabulary of `CONTEXT.md`; UI, code and docs in English | `.claude/factory.md` |

## Definition of done
- All acceptance criteria of TICKET-036 and TICKET-039 are met, and each brief is closed with a Resolution
- `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- Identify and all three quizzes can be used from the keyboard alone
- Going to Practice and back leaves the other tabs untouched
- All quality gates pass: `npm run check && npm test && npm run test:e2e`

## Scenarios and checks
None configured (`simulation` off, `quality_checks` empty). Three browser criteria go in `e2e/`: Identify from the keyboard, all three
quizzes from the keyboard, and Practice and back.
