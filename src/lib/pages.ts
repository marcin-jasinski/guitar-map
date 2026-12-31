/**
 * The addresses of the site and what search engines read there (TICKET-046). The build writes
 * one HTML file per page from this list, and the app shows the same heading and text, so the two
 * cannot drift apart. Pure: runs in Node at build time and in the browser.
 */
export const SITE = 'https://www.guitar-map.com';

export type PageTab = 'scale' | 'chord' | 'arpeggio' | 'progression' | 'identify' | 'practice';

export type Page = {
  /** `/` or one segment. `vercel.json` maps each one to its file. */
  path: string;
  /** The tab the address opens; none on the home page, which brings back the last view. */
  tab?: PageTab;
  /** What links to the page call it. */
  name: string;
  title: string;
  description: string;
  heading: string;
  tagline: string;
  /** Trusted HTML, written here. No heading may contain "Guitar Map": the tests find the app by it. */
  sections: { heading: string; html: string }[];
};

const TUNINGS = `<p>Standard, half-step down, drop D, DADGAD, open G, open D, all-fourths and 7-string standard are ready to pick, and so are 4-, 5- and 6-string bass. For anything else, set the note of each string yourself, on 4 to 8 strings. A capo can go on frets 1 to 11, and the neck can be mirrored for left-handed players.</p>`;

export const HOME: Page = {
  path: '/',
  name: 'Home',
  title: 'Guitar Map — Scales, Chords & Arpeggios in Any Tuning',
  description:
    'Free interactive guitar and bass fretboard. See and hear scales, chords, arpeggios and progressions in any tuning, with capo. No account needed.',
  heading: 'Guitar Map: scales, chords and arpeggios in any tuning',
  tagline: 'A free interactive fretboard for guitar and bass. Pick a tuning, see the shape, hear it played.',
  sections: [
    {
      heading: 'One fretboard, six ways to use it',
      html: `<ul>
<li><a href="/scale">Scale finder</a>: 18 scales and modes on every root, with their diatonic triads and sevenths.</li>
<li><a href="/chord">Chord finder</a>: playable voicings from open shapes to extended and altered chords, and up to three chords on one neck.</li>
<li><a href="/arpeggio">Arpeggio finder</a>: the notes of any chord, one at a time, in one position or over up to three octaves.</li>
<li><a href="/progression">Chord progression player</a>: build a progression in any key and play it in time.</li>
<li><a href="/identify-chords">Chord identifier</a>: set the frets you are holding and get the name of the chord.</li>
<li><a href="/practice">Fretboard practice</a>: quizzes on notes and intervals, by eye and by ear.</li>
</ul>`,
    },
    {
      heading: 'Works in the tuning you play',
      html: `<p>Shapes are worked out from the notes of your strings, not looked up in a chart. That is why every scale and chord works in every tuning.</p>${TUNINGS}`,
    },
    {
      heading: 'Common questions',
      html: `<h3>Is it free?</h3>
<p>Yes. There is nothing to pay and no account to create.</p>
<h3>Does it work for bass?</h3>
<p>Yes. There are presets for 4-, 5- and 6-string bass, and they play back with bass sounds.</p>
<h3>Can I use it offline?</h3>
<p>Yes. After one visit online it also opens and plays without a connection, and you can install it from the menu of most browsers.</p>
<h3>Can I save or share a shape?</h3>
<p>You can save a view as a favorite in your browser, copy a link that opens the same view, download the neck as an SVG or PNG image, or print it.</p>`,
    },
  ],
};

export const PAGES: readonly Page[] = [
  HOME,
  {
    path: '/scale',
    tab: 'scale',
    name: 'Scale finder',
    title: 'Guitar Scale Finder for Any Tuning — Guitar Map',
    description:
      'See and hear 18 guitar scales and modes on every root, in standard, DADGAD, drop D, open or custom tunings. Free, for guitar and bass.',
    heading: 'Guitar Map: scale finder for any tuning',
    tagline: 'Pick a root, a scale and a tuning to see the notes on the neck and hear them played.',
    sections: [
      {
        heading: 'How to find a scale on the neck',
        html: `<ol>
<li>Choose the root note and the scale.</li>
<li>Choose your tuning, and a capo if you use one.</li>
<li>Look at one position of 4 to 6 frets, at one to three octaves from a root, or at the whole neck.</li>
<li>Label the notes with names, scale degrees or intervals, then press Play to hear the scale at your tempo.</li>
</ol>`,
      },
      {
        heading: 'Scales and modes included',
        html: `<ul>
<li><strong>Major modes:</strong> Ionian, Dorian, Phrygian, Lydian, Mixolydian and Locrian.</li>
<li><strong>Minor:</strong> natural (Aeolian), harmonic and melodic.</li>
<li><strong>Pentatonic and blues:</strong> a minor and a major one of each.</li>
<li><strong>Dominant and symmetric:</strong> Phrygian dominant, altered, whole tone and both diminished scales.</li>
</ul>`,
      },
      {
        heading: 'Chords inside the scale',
        html: `<p>In a seven-note scale, pick a degree from I to vii to light up its triad or seventh chord among the scale notes. From there you can open that chord in the <a href="/chord">chord finder</a>, or use the same key to build a <a href="/progression">chord progression</a>.</p>`,
      },
      { heading: 'Scales in alternate tunings', html: TUNINGS },
    ],
  },
  {
    path: '/chord',
    tab: 'chord',
    name: 'Chord finder',
    title: 'Guitar Chord Finder for Any Tuning — Guitar Map',
    description:
      'Find playable guitar chord shapes in any tuning, with or without a capo: triads, sevenths, sus, extended, altered and slash chords. Free.',
    heading: 'Guitar Map: chord finder for any tuning',
    tagline: 'Pick a chord and a tuning, then step through shapes you can play and hear each one.',
    sections: [
      {
        heading: 'How to find a chord shape',
        html: `<ol>
<li>Choose the root and the type of chord, and a bass note if you want a slash chord.</li>
<li>Choose your tuning, and a capo if you use one.</li>
<li>Step through the voicings with the arrows. The strings you do not play are marked, and if a shape leaves out a note, the text below the neck says which.</li>
<li>Press Play to hear the shape strummed.</li>
</ol>`,
      },
      {
        heading: 'Chord types included',
        html: `<p>Triads, sevenths, sixth, sus and add chords, extended chords up to the 13th, altered dominants such as 7♯9 and 7♭5, and three-note shell chords.</p>`,
      },
      {
        heading: 'Compare chords and find scales that fit',
        html: `<p>Put up to three chords on the same neck to see which notes they share. With one chord on show, a list names the scales on its root that hold all its notes, and each opens in the <a href="/scale">scale finder</a>. If you know the shape but not the name, use the <a href="/identify-chords">chord identifier</a>.</p>`,
      },
      { heading: 'Chords in alternate tunings', html: TUNINGS },
    ],
  },
  {
    path: '/arpeggio',
    tab: 'arpeggio',
    name: 'Arpeggio finder',
    title: 'Guitar Arpeggio Finder for Any Tuning — Guitar Map',
    description:
      'See and hear guitar arpeggio shapes for triads, sevenths, extended and altered chords, in one position or up to three octaves, in any tuning.',
    heading: 'Guitar Map: arpeggio finder for any tuning',
    tagline: 'Pick a chord to see its notes across the neck and hear them one at a time.',
    sections: [
      {
        heading: 'How to find an arpeggio shape',
        html: `<ol>
<li>Choose the root and the type of chord.</li>
<li>Choose your tuning, and a capo if you use one.</li>
<li>Stay in one position of 4 to 6 frets, follow a path over one to three octaves, or show the whole neck.</li>
<li>Press Play. You can set the tempo, run up and back down, and loop the run to practise along.</li>
</ol>`,
      },
      {
        heading: 'What the colors mean',
        html: `<p>The root, 3rd, 5th and 7th each have their own color, so you can see which chord tone you land on. Labels show note names or intervals.</p>`,
      },
      {
        heading: 'Arpeggios, chords and scales',
        html: `<p>An arpeggio is a chord played one note at a time. To strum the same notes, use the <a href="/chord">chord finder</a>. The list of scales that fit takes you to the <a href="/scale">scale finder</a>, where the notes between the chord tones are filled in.</p>`,
      },
      { heading: 'Arpeggios in alternate tunings', html: TUNINGS },
    ],
  },
  {
    path: '/progression',
    tab: 'progression',
    name: 'Chord progression player',
    title: 'Guitar Chord Progression Player & Builder — Guitar Map',
    description:
      'Build a chord progression in any key, see a guitar shape for every chord and play it in time with a metronome. Any tuning, with capo. Free.',
    heading: 'Guitar Map: chord progression builder and player',
    tagline: 'Build a progression in any key, see each chord on the neck and play along in time.',
    sections: [
      {
        heading: 'How to build a progression',
        html: `<ol>
<li>Load a ready-made progression, or start your own in a major or minor key.</li>
<li>Add chords by Roman numeral, or type a symbol such as Dm7.</li>
<li>Step through the chords. Each one gets a shape on the neck, and you can pick another and keep it.</li>
<li>Set the tempo, the beats per bar and the length of each chord, then press Play.</li>
</ol>`,
      },
      {
        heading: 'Progressions to start from',
        html: `<p>I–V–vi–IV, I–vi–IV–V, ii–V–I, 12-bar blues, Mixolydian rock, Dorian vamp, borrowed iv, secondary dominant, Andalusian cadence and minor ii–V–i. Change the key, and the chords move with it.</p>`,
      },
      {
        heading: 'Practise over the chords',
        html: `<p>Loop the progression, add a click and a count-in, or silence the chords and keep only the click. The page suggests a parent scale to solo with; explore more of them in the <a href="/scale">scale finder</a>, or follow the chord tones with the <a href="/arpeggio">arpeggio finder</a>.</p>`,
      },
      { heading: 'Progressions in alternate tunings', html: TUNINGS },
    ],
  },
  {
    path: '/identify-chords',
    tab: 'identify',
    name: 'Chord identifier',
    title: 'Guitar Chord Identifier: Name Any Shape — Guitar Map',
    description:
      'What chord is this? Set the frets you are holding and get the chord name, slash chords and other names included. Works in any tuning, with capo.',
    heading: 'Guitar Map: chord identifier for any tuning',
    tagline: 'What chord is this? Click the frets you are holding and see its name.',
    sections: [
      {
        heading: 'How to name a chord from its shape',
        html: `<ol>
<li>Choose your tuning, and a capo if you use one.</li>
<li>Click the neck where your fingers are, or pick a fret for each string from the menus.</li>
<li>Click a note again to mute that string.</li>
<li>Read the name under the neck, and press Play to check that it sounds like your chord.</li>
</ol>`,
      },
      {
        heading: 'Why one shape can have several names',
        html: `<p>The same notes can belong to more than one chord: C6 and Am7, for example, share all four. The name that fits best is shown large, taking the lowest note into account, and the others are listed after it. It takes at least three different notes to name a chord; the same note in another octave does not count.</p>`,
      },
      {
        heading: 'Name chords in alternate tunings',
        html: `<p>A shape you know from standard tuning is often another chord in DADGAD or open G. The name comes from the notes that sound, so it is right for your tuning.</p>${TUNINGS}<p>To go the other way, from a name to a shape, use the <a href="/chord">chord finder</a>.</p>`,
      },
    ],
  },
  {
    path: '/practice',
    tab: 'practice',
    name: 'Fretboard practice',
    title: 'Guitar Fretboard Practice: Notes & Intervals — Guitar Map',
    description:
      'Learn the notes on the guitar neck with free quizzes: name the note, find the interval and hear the interval. For guitar and bass, in any tuning.',
    heading: 'Guitar Map: fretboard practice for notes and intervals',
    tagline: 'Three short quizzes to learn the neck by eye and by ear.',
    sections: [
      {
        heading: 'Three fretboard quizzes',
        html: `<ul>
<li><strong>Name the note:</strong> a dot appears on the neck, and you pick its note.</li>
<li><strong>Find the interval:</strong> you see a root and find, say, its flat 3rd on the neck.</li>
<li><strong>Hear the interval:</strong> two notes are played, and you name the distance between them.</li>
</ul>`,
      },
      {
        heading: 'A simple way to learn the notes',
        html: `<p>Start with frets 0–4 and natural notes only. When most answers come at once, go on to frets 0–12, then add sharps and flats. From fret 12 up the notes repeat, an octave higher. The score and the streak show how you are doing.</p>`,
      },
      {
        heading: 'Practise in your own tuning',
        html: `${TUNINGS}<p>Once the notes are familiar, use them in the <a href="/scale">scale finder</a> or the <a href="/chord">chord finder</a>.</p>`,
      },
    ],
  },
];

/** The page at an address, with or without a slash at the end; `undefined` for any other address. */
export const pageAt = (pathname: string): Page | undefined =>
  PAGES.find((page) => page.path === (pathname.replace(/\/+$/, '') || '/'));

/** The page that belongs to a tab. */
export const pageOf = (tab: PageTab): Page => PAGES.find((page) => page.tab === tab)!;

/** The text under the app, with links to the other pages. */
export function aboutHtml(page: Page): string {
  const sections = page.sections.map(({ heading, html }) => `<h2>${heading}</h2>\n${html}`);
  const links = PAGES.filter((other) => other !== page).map(({ path, name }) => `<a href="${path}">${name}</a>`);
  return `${sections.join('\n')}\n<nav aria-label="More tools">${links.join(' ')}</nav>`;
}
