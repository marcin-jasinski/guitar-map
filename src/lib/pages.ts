/**
 * The addresses of the site and what search engines read there (TICKET-046). The build writes
 * one HTML file per page from this list, and the app shows the same heading and tagline, so the two
 * cannot drift apart. Pure: runs in Node at build time and in the browser.
 */
export const SITE = 'https://www.guitar-map.com';

export type PageTab = 'scale' | 'chord' | 'arpeggio' | 'progression' | 'identify' | 'practice';

export type Page = {
  /** `/` or one segment. `vercel.json` maps each one to its file. */
  path: string;
  /** The tab the address opens; none on the home page, which brings back the last view. */
  tab?: PageTab;
  name: string;
  title: string;
  description: string;
  heading: string;
  tagline: string;
};

export const HOME: Page = {
  path: '/',
  name: 'Home',
  title: 'Guitar Map — Scales, Chords & Arpeggios in Any Tuning',
  description:
    'Free interactive guitar and bass fretboard. See and hear scales, chords, arpeggios and progressions in any tuning, with capo. No account needed.',
  heading: 'Guitar Map: scales, chords and arpeggios in any tuning',
  tagline: 'A free interactive fretboard for guitar and bass. Pick a tuning, see the shape, hear it played.',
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
  },
];

/** The page at an address, with or without a slash at the end; `undefined` for any other address. */
export const pageAt = (pathname: string): Page | undefined =>
  PAGES.find((page) => page.path === (pathname.replace(/\/+$/, '') || '/'));

/** The page that belongs to a tab. */
export const pageOf = (tab: PageTab): Page => PAGES.find((page) => page.tab === tab)!;
