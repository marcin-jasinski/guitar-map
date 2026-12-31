# Guitar Map

Find scale, chord and arpeggio shapes across arbitrary guitar and bass tunings. Every shape is
computed client-side from an interval formula plus a tuning definition, so standard,
all-fourths, DADGAD, 4- to 6-string bass and any custom tuning, with or without a capo, work from the same engine — no
per-tuning authoring.

Six tabs — **Scale**, **Chord**, **Arpeggio**, **Progression**, **Identify**, **Practice** — share one fretboard:
pick a root/key, or on Identify set the frets yourself and get the chord's name, see the shape drawn (with diatonic triad or seventh and multi-chord-overlay highlighting), hear
it played back through a sampled guitar or bass tone, and save the whole view as a favorite. Practice asks you to name notes and find intervals on the neck, and to name intervals by ear. See
[`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) for how to use it, and [`CONTEXT.md`](CONTEXT.md)
for the tech stack, module map, and domain glossary.

The app can be installed from the browser's menu, and after one online visit it loads and plays offline.

Built to [`wayfinder/guitar-map/spec.md`](wayfinder/guitar-map/spec.md); section numbers
in the code comments refer to it.

```sh
npm install
npm run dev      # local dev server
npm test         # theory, view and render tests
npm run test:e2e # browser tests on the production build (once: npx playwright install chromium)
npm run check    # svelte-check + tsc
npm run build    # static bundle in dist/, no backend; the host maps /scale to scale.html, see vercel.json
```

## Layout

| File | What lives there |
|---|---|
| `src/lib/theory.ts` | Scales, chords, the key-correct spelling engine, tunings and whether one is a guitar or a bass, pitch → MIDI → Hz |
| `src/lib/progression.ts` | Chord-progression model: key + Roman-numeral chords, presets |
| `src/lib/identify.ts` | Chord names for a set of notes or frets, best first; the default frets of the Identify tab |
| `src/lib/quiz.ts` | The practice quizzes: questions, answers and score |
| `src/lib/transport.ts` | When every beat and strum of one progression lap falls |
| `src/lib/view.ts` | Content selection → what the fretboard draws and what audio plays |
| `src/lib/neck.ts` | Fret → x on the drawn neck and back, also mirrored for left-handed players |
| `src/lib/store.svelte.ts` | Favorites, custom tunings and the last active view in `localStorage`; validates untrusted views |
| `src/lib/share.ts` | A view as a URL hash and back, for share links |
| `src/lib/export.ts` | The neck as a standalone SVG or a PNG, and the file download |
| `src/lib/backup.ts` | Favorites and custom tunings as a backup file, and merging one back in |
| `src/lib/audio.svelte.ts` | Tone.js sampler playback on guitar or bass samples: single note, strum, and looping scale, arpeggio and progression runs |
| `src/lib/Fretboard.svelte` | Whole-neck SVG render with the position window in place |
| `src/lib/Progression.svelte` | Progression tab UI |
| `src/lib/Practice.svelte` | Practice tab UI |
| `src/lib/TuningPicker.svelte` | Preset + custom tuning selection and builder, the capo, and the left-handed setting |
| `src/lib/Favorites.svelte` | Save/load/rename/delete favorites panel, "Copy link" to the current view, and backup export and import |
| `src/lib/ScalesThatFit.svelte` | The list of scales that fit a chord, on the Chord and Arpeggio tabs |
| `src/lib/ChordNames.svelte` | The chord names that fit the frets, on the Identify tab |
| `src/lib/pages.ts` | The address, title and heading of each page of the app |
| `src/App.svelte` | Tabs, sidebar controls and view state |
| `seo/html.ts` | The HTML file of each page and the sitemap, written at build time |
| `pwa/precache.ts` | Which files the service worker stores and under which cache name, worked out at build time |
| `pwa/sw.js` | Template of the service worker that makes the app work offline |

The spelling engine is the one piece of non-trivial pure logic, so its tricky cases
(F♯ major → E♯, C blues' repeated G, Cdim7's B𝄫) are pinned in `theory.test.ts`.
