# User Guide

Guitar Map shows scale, chord, arpeggio and progression shapes on a fretboard, or a shape you
set yourself, in whatever tuning you play, and quizzes you on the notes and intervals of the neck, by eye and by ear. Nothing is pre-drawn — everything is computed live, so any tuning works.

## The six tabs

- **Scale** — pick a root and a scale. The scales are listed under four headings: Major modes, Minor
  (natural, harmonic, melodic), Pentatonic and blues (minor and major of each), and Dominant and
  symmetric (Phrygian dominant, altered, whole tone, and the whole–half and half–whole diminished
  scales). Play it, or pick a diatonic triad chip (`I ii iii IV V vi vii°`) to highlight just that
  triad within the scale; click it again to clear. The **Triads / 7ths** switch above the chips
  turns them into seventh chords (`Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7`): a chip then highlights
  four notes, the 7th in its own color. The switch keeps the selected degree and is saved with the
  view. The switch and the chips only appear for seven-note
  scales (pentatonic, blues, whole-tone and diminished scales don't have one).
  With a chip selected, **Open in Chord tab** shows that chord alone in the Chord tab, in place of what
  was there. **Add to overlay** adds it to the chords already in the Chord tab, up to three; with three
  there, the button is off and a line below it says why. If you have not opened the Chord tab yet, the
  overlay starts with that chord. A root the menu does not list gets its other name: E♯° opens as F°.
- **Chord** — pick a root and chord type. The types are listed under six headings: Triads,
  Sevenths, Sixth / sus / add, Extended (`9`, `maj9`, `m9`, `11`, `m11`, `13`), Altered (such as
  `7♯9` or `7♭5`) and Shell (three notes). The Arpeggio and Progression tabs offer the same list.
  **+ Add chord** brings in up to two more chords
  (three total) as an overlay on the same neck: shared notes render as a split-color fill, so
  you can see which chords share a tone. Each chord slot has its own play button.
  With one chord, **Scales that fit** lists the scales on the chord's root that hold all its notes; a
  slash bass is not counted. The first five show, and **Show all** lists the rest. Click a scale to open
  it on the Scale tab; the chord is still there when you come back. A chord root the menu does not list
  gets its other name: the scales for C♭7 are on B. No scale here fits `maj7♯5`, and the list says so. The 5th
  counts even where a shape may leave it out, so the altered scale is not listed for `7♯9`.
- **Arpeggio** — a chord's notes, played one at a time instead of strummed. Looks identical to
  viewing that chord directly, and has the same **Scales that fit** list.
- **Progression** — build a chord progression in a key (Roman numerals, with secondary
  dominants like `V7/V`), step through it, and jump a chord over to the Chord tab to see its
  shape on the neck. Each chord gets an automatic voicing, read out below the neck; stepping to
  another one with **◄ / ►** pins it to that chord, and **Clear** goes back to automatic. A pinned
  voicing that no longer fits, after a change of tuning, capo, string count or major/minor, is ignored:
  the chord gets an automatic voicing and a note below the neck names it. The pin is kept, so it
  comes back when you undo the change.
  You can also type a chord symbol, such as `Dm7`. Common spellings work too: `M7`, `Maj7` or `Δ` for
  `maj7`; `min` or `-` for `m`, as in `C-7`; `dim`, `aug` and `ø`; `69` for `6/9`; `7alt` for `7♯9`;
  `#` and `b` for `♯` and `♭`; and parentheses, as in `G7(b9)` or `Cm(maj7)`.
- **Identify** — set a shape of your own, one fret per string. Click a position on the neck to set that
  string's fret, and click its note to mute the string; a muted string shows × at the nut. The
  **String 1 fret** to **String 6 fret** menus do the same from the keyboard or a touch screen: `×` is
  muted and `0` is open (with a capo, the capo's own fret is). **Play** strums the notes you set and is off while every string is muted;
  **Clear** mutes them all. The tab starts from an open C shape, `x-3-2-0-1-0`, in any tuning with six
  strings, and with every string muted in others. Another tuning with as many strings keeps your frets;
  a change of the string count starts over. A capo moves the shape up with it and mutes the strings that no longer fit (see
  [Tuning](#tuning)). The notes always show their names, and clicking one does not
  play it.
  Under the neck, the chord name that fits best is shown large, and any others under **Also**. They are named
  by the notes that sound, so the same frets can have another name in another tuning. "(no 5th)" after a name
  means the shape leaves out the chord's 5th, as `3-x-3-4-x-x` does for G7. The notes take the best name's
  spelling and colors, and **B** marks the bass of a slash chord. **Open in Chord tab** beside a name shows
  that chord alone in the Chord tab, slash bass included, from its first shape and not the one you set; your
  frets are still there when you come back. "Add at least three different notes" means there is too little to
  name: the same note in another octave does not count. If no name fits, the notes are listed with "No common
  chord name fits", and they all have one neutral color.
- **Practice** — three quizzes; pick one under **Quiz**. **Name the note**: the neck shows one dot marked `?`, and you pick its note from the 12
  buttons below. Only your first answer counts. After a right one the next question comes by itself; after
  a wrong one the neck shows the right note until you press **Next**. The score shows right answers out of
  all, and the streak counts right answers in a row. **Fret range** sets where the questions come from
  (frets 0–4, 0–12 or the whole neck, which is 0–24 without a capo; 0–12 to begin with), and **Natural notes only** leaves out sharps and flats.
  Changing the quiz or either setting starts the score over; changing the tuning or the capo only brings a new question.
  Clicking a dot plays nothing, since the sound could give the answer away.
  **Find the interval**: the neck shows a root, and you find, say, its ♭3. Click it on the neck, or choose its
  string (1 is the highest) and fret below and press **Check**. Any octave is right; after a wrong answer the
  neck shows every right place in the range. The shown root does not count as an answer: for an 8, pick another
  place with its note. The highlighted frets are the range, and clicks beyond them do nothing. This quiz has no
  **Natural notes only**.
  **Hear the interval**: a root and then a higher note are played, with nothing on the neck, and you pick the
  interval from 12 buttons, `♭2` to `8`. **Replay** or the `R` key plays the two notes again, as often as you
  like, also after your answer; press it too if the first question came while the sounds were still
  loading. After your answer the neck shows both notes. **Fret range** sets where the notes come from, and
  there is no **Natural notes only** here either. Changing the quiz or leaving the tab stops the sound. Settings and score are not saved: they
  start over when you leave the tab. There are no favorites or links here.

Switching tabs remembers what you had selected in the tab you're leaving. Refreshing the page
brings back the view you were on, tuning and capo included; the other tabs start fresh. Practice leaves the
other tabs as they were, and refreshing on it brings back the last view you had on another tab.
Each tab also has an address of its own to bookmark: `/scale`, `/chord`, `/arpeggio`, `/progression`,
`/identify-chords` and `/practice`. It opens that tab in the tuning you last used, and changes when you switch
tabs. The home page keeps its address and opens on your last view.
A chord or scale opened from another tab starts at its first shape or root. A region you dragged on the neck
stays in force, though, and can clip what opens until you clear it, change the capo or pick a tuning with
another number of strings.

## How much of the neck to show ("Show")

- **Position** (scale/arpeggio) or **Voicings** (a single chord) — a 4–6 fret window you slide
  along the neck, or a list of playable fingerings for that one chord. Chords with four or more
  notes (slash chords over a bass from outside the chord included) and shells may show shapes with
  one muted inner string. A shape may leave out a less important tone, such as the 5th of a 7th
  chord; the text below the neck then names it.
- **Octaves** — 1–3 octaves up from a root, with faint "ghost" markers showing other places the
  same shape could start; click one to jump there. When no path within normal reach covers the chosen
  octaves, a string may take extra notes.
- **Whole neck** — every occurrence of every note, up to the last fret (24 without a capo), no window.
- **◄ / ►** (or the arrow keys) step through whichever of the above you're on: window position,
  chord voicing, or octave-start root. The window moves the way the arrow points, so on a
  left-handed neck **►** goes to the lower frets. In a list of voicings or roots, **►** is always the next one.

You can also **drag a rectangle directly on the fretboard** to select a custom region — this is
a session-only way of looking, not saved with favorites. The Identify tab has none of these
controls: it always shows the whole neck with the frets you set, and dragging does nothing there.
The same goes for the Practice tab, with its question.

## Saving the neck as an image

**SVG** and **PNG**, above the neck on every tab, download it as an image: SVG stays sharp at any
size, and PNG opens everywhere. The image always holds the whole neck, even the part scrolled out of
view, with the notes you see now: a dragged region, a voicing or the progression's layers stay as
they are. Its colours follow your light or dark theme. A title above the neck names what is shown,
the tuning and the capo; on the Progression tab it also names the current chord, and on the
Identify tab the best chord name comes before the frets. On the Practice tab it names the quiz, never
the answer. A very long title is cut to fit.

**Print**, beside them, opens the browser's print dialog for a landscape page, always in light colours.
The page holds only the heading, the whole neck with the notes you see now, and the legend; the
Identify tab adds its best chord name. The Practice and Progression tabs have no legend. The
page of the Progression tab has the same title as the image, and under the neck the notes to swap and
any warnings.

## Labels

Toggle note **names**, scale **degrees**, or **intervals**; the Identify tab always shows names. Degrees need a key, so they're only
offered on the Scale tab. With 2+ chords overlaid, labels lock to names (there's no single root
to number degrees against).

In a chord, intervals name the added notes the way the chord symbol does: `9`, `11` and `13`, with
their accidentals (`♭9`, `♯9`), rather than `2`, `4` and `6`. The plain numbers stay where the note is
not such an extension: `2` in sus2, `4` in the sus4 chords, `6` in the sixth chords. In scales, and for
a bass note from outside the chord, the numbers are always the plain ones.

## Tuning

Pick a preset or build a custom tuning. The list has the groups **Guitar** (standard, drop D, DADGAD, open
tunings, 7-string, all-fourths, …), **Bass** (standard, drop D, 5-string and 6-string) and, once you have
saved a tuning of your own, **Yours**. In a custom tuning, choose a note and
octave per string. Strings are numbered as on the neck: string 1 is the highest. Any pitch set is accepted — odd tunings get a
non-blocking warning, never a block. String count follows the tuning (4–8 strings), so basses
and 7/8-string guitars work the same way.

On a bass with 4 or 5 strings, three octaves do not fit above every root, so the path may then stop early. A capo
shortens the neck, so with one the path may stop early on a guitar too. The note range shown for **Octaves** still
names the full span. Four
strings cannot sound all five notes of a 6/9 chord: the text below the neck names what a shape leaves out.

A bass sounds like a bass: it plays recordings of an electric bass, and a guitar those of an acoustic guitar. The
tuning decides, custom ones included: it is a bass if its highest open string is below G3. The bass sounds load
the first time you use such a tuning. Until "Loading bass sounds…" goes away, the notes you play are silent. If the sounds of an instrument fail to
download, its loading line stays and it is silent until you refresh the page.

**Capo**, under the tuning on every tab, puts a capo on fret 1 to 11, or none. It stays on when you choose
or edit a tuning. With a capo:

- Frets keep the numbers they have on the guitar, counted from the nut, everywhere in the app: with capo 2 the neck
  starts at 2. A string left open rings at the capo, so it is written as `2` and not `0`, and it sounds as many
  semitones higher as the capo's fret. Tabs often count from the capo instead: add its fret to compare. The neck shows a bar labelled "Capo 2" there and the sounding notes of the
  open strings. The inlays stay where they are on the guitar.
- The root you pick is the one that sounds. With capo 2, an A major chord can be held as `5-4-2-2-2-5`, the
  open G shape. The heading of the Scale, Chord and Arpeggio tabs names that shape too, as in
  `A · G shape, capo 2`, and the chord list of the Progression tab shows it beside each chord: `Am7`, `Gm7 shape`.
  Favorites and exported images are named by the sounding chord alone, with the capo.
- The neck is shorter: it starts at the capo and still ends at fret 24. Nothing is shown or played behind the capo.

Changing the capo leaves the position window on the same frets, or moves it just clear of the capo, goes back to the first
voicing or octave root, and clears a region you dragged. Shapes move with the capo, and some no longer fit on the neck:

- **Identify** mutes the strings whose fret would move past fret 24, also while another tab is open. The other frets stay.
  Removing the capo does not bring the muted strings back.
- A **pinned voicing** on the Progression tab that no longer fits is ignored but kept, so it comes back when you remove the capo.
- **Practice** offers the shorter whole neck as its longest range, such as 5–24 with capo 5. If you were on the whole neck, you
  stay on it, and the score is kept.

**Left-handed neck**, under the capo on every tab, mirrors the neck: the nut is on the right and the
frets run left, with the strings in the same order from top to bottom. On a screen too narrow for the
whole neck, the neck starts at its nut and scrolls by itself to the shape or question shown, except on the Identify tab. Frets written as text, such as `x-3-2-0-1-0`, still go from the
lowest string to the highest. The setting is yours, not part of a view: this browser remembers it, and
favorites, links and backups neither hold nor change it.

## Favorites

**Save** captures the whole current view — tuning, capo, what's selected, the window/label
state — so **Load** restores it exactly. Loading also clears a custom region dragged on the neck
and stops any playback. Rename or delete from the favorites panel. A view of
the Identify tab is saved under its best chord name, frets and tuning, such as `C (x-3-2-0-1-0) — Standard`, or
under the frets and tuning alone if no name fits. Custom
tunings you build are also remembered on their own, so they reappear in the tuning picker even
without saving a favorite. They are kept without the capo: a favorite or link brings back its own capo, or none.

**Copy link**, beside **Save**, copies a link that holds the same view: tuning, capo, what's selected, and
the window/label state. The whole view is in the link itself, so nothing is uploaded, and copying
changes neither your favorites nor your custom tunings. A custom region dragged on the neck is not
part of the link. If the browser does not allow copying, the link appears selected in a box below
the button, ready to copy by hand.

**Opening a link** shows the view it holds, in place of the view you were on, and stops any playback.
It saves nothing to your favorites or custom tunings: use **Save** if you want to keep the view. The
link then leaves the address bar, so refreshing the page brings back the view as you last changed it.
"This link could not be read." means the link is incomplete or damaged, or was not made by Guitar
Map. Your own view stays, and **Dismiss** hides the message; ask for the link again.

**Export** downloads a backup file, `guitar-map-backup-YYYY-MM-DD.json`, with all your favorites and
custom tunings. Settings and the view you are on are not in it. The button is off while there is nothing
to save. Use the file to keep a copy, or to move to another browser or device.

**Import** reads such a file and adds what it holds to what you already have; it never replaces or
removes anything. A line below the buttons says how much was added, how much was already here and how much
could not be read. A favorite that is already here keeps its current name, even if the file has another
one, and so does a custom tuning with the same strings. Importing the same file again adds nothing, but
favorites and tunings you deleted since then come back. An imported custom tuning with the name of
one you already have, but other strings, is listed in the tuning picker, but choosing it there selects the
first of the two. A file that is not a Guitar Map backup, comes from
a newer version or is over 5 MB is refused, and nothing changes.

## Playback

Click any note to hear it, except on the Identify and Practice tabs. Chords strum low-to-high; scales and arpeggios play their notes in
sequence. Playback follows what's actually drawn — step to a different voicing or octave and the
sound moves with it.

On the Scale and Arpeggio tabs, three controls beside and below Play set how a run goes. Both tabs share
them, and they are not saved with favorites or links:

- **↑↓** — off to begin with. Runs up and back down, ending on the first note.
- **⟳** — off to begin with. Repeats the run without a gap; with **↑↓** on, the lowest note is played once
  where two laps meet. Switch it off and playback ends with the lap under way.
- **BPM** — the tempo, 40 to 240 beats per minute, 100 to begin with, with two notes to a beat. A typed
  number takes effect when you press Enter or leave the field; one outside the range becomes the nearest
  allowed tempo.

A change made while a run repeats, whether to the tempo, **↑↓**, the notes shown, the tuning or the capo, is heard
from the next lap. If no notes are left to play, playback ends with the lap under way.

A switch between a guitar and a bass tuning, here or in a progression, is also heard from the next lap. That lap is
silent until the new sounds have loaded; the time and the highlighted chord go on, and the sound joins in.

**Play progression** plays the chords in time, and the highlighted chord follows the sound. A chord
longer than a bar is strummed again at every bar's length. With **⟳** on, the progression repeats
without a gap; switch it off and playback ends with the lap under way. Three controls set the time:

- **BPM**, below Play — the tempo, 40 to 240 beats per minute, 100 to begin with. Type it or drag the
  slider. A typed number takes effect when you press Enter or leave the field; one outside the range
  becomes the nearest allowed tempo.
- **Beats per bar** — 2, 3, 4 or 6; 4 to begin with.
- **Beats**, on each chord after **Edit progression** — how long that chord lasts, 1 to 16 beats. A new
  chord lasts 4, whatever the beats per bar. The list shows the length only when it is not 4.

Three switches under Play make it a metronome. They are not saved with favorites or links:

- **Click** — off to begin with. A click on every beat, higher on the first beat of each bar.
- **Count-in** — off to begin with. One bar of clicks before the first lap, even with **Click** off.
  The highlighted chord waits until the count-in is over.
- **Chords** — on to begin with. Switch it off to silence the chords; the highlighted chord still moves
  through the progression.

For a plain metronome, switch **⟳** and **Click** on and **Chords** off, then press Play.

**Click** and **Chords** act from the next beat or strum, and **Count-in** the next time you press Play.
Changes to tempo, beats per bar, lengths, chords, voicings, tuning or capo are heard from the next lap. Tempo, beats per
bar and lengths are saved with favorites and links; loading a preset keeps the tempo and beats per bar.

**Stop** cuts a scale, arpeggio or progression at once, including what is still sounding, and so
does switching tabs or loading a favorite. Notes and chords you click yourself ring on.

## Install and offline use

After one visit online, the app also loads and plays without a network, guitar and bass alike. It first has to
finish downloading: about 3 MB, in the background, while you use it.

You can install it like any other app, from the browser's own menu: look for "Install app" or "Add to Home Screen".
The wording varies, and not every browser offers it.

On a very weak signal, or when the server has a problem, the app opens its saved copy: after a few seconds if the page
does not arrive. That copy can be one version behind. A new version replaces it once it has downloaded and all of the
app's tabs and windows are closed.

## Keyboard

- **← / →** — nudge the current position/voicing/octave-root, same as the on-screen arrows. The position
  moves the way the arrow points, also on a left-handed neck.
  (Ignored on the Identify and Practice tabs, and while an input (a checkbox too), a select or a textarea has focus.)
- **Tab**, then **Enter** or **Space** — play the note you are on, or on the Identify tab mute its
  string, which moves you to that string's menu. On the Practice tab it plays nothing.
- **Enter** — on the Practice tab, pick the answer you are on, and after a wrong answer go to the next
  question.
- **R** — in "Hear the interval" on the Practice tab, play the two notes again. (Ignored while a text input
  or select has focus.)
