import { expect, test } from 'vitest';
import { CHORDS, PRESET_TUNINGS, ROOTS, SPELLED_ROOTS, fretMidi, instrumentFor, midiOf, notePc, pitchFromMidi, requiredTones, type Tuning } from './theory';
import {
  PARENT_SCALES,
  PRESET_PROGRESSIONS,
  chordCandidates,
  chordNotesOf,
  chordRoot,
  chordSymbolOf,
  guideCells,
  guideMove,
  guideVoices,
  inferParent,
  keyShift,
  ALL_LAYERS,
  numeralOf,
  parseChord,
  pinFits,
  progressionDots,
  scaleKeyOf,
  shiftPins,
  solveChain,
  type Chord,
  type Deg,
  type Key,
  type Progression,
  type Voicing,
} from './progression';

const C_MAJ: Key = { root: 'C', tonality: 'major' };
const A_MIN: Key = { root: 'A', tonality: 'minor' };

test('symbol derivation — secondary dominant resolves relatively', () => {
  // V7/V in C: degree 5 above the target V (=G), so D7 — not the diatonic G7.
  const v7ofV: Chord = { degree: 5, quality: 'dom7', of: { degree: 5 } };
  expect(chordRoot(C_MAJ, v7ofV)).toBe('D');
  expect(chordSymbolOf(C_MAJ, v7ofV)).toBe('D7');
  expect(numeralOf(C_MAJ, v7ofV)).toBe('V7/V');
});

test('symbol derivation — a ♭-altered degree spells against the key', () => {
  // ♭VII in C major is B♭ (a borrowed major triad); the flat is load-bearing here.
  const flat7: Chord = { degree: 7, quality: 'major', alter: -1 };
  expect(chordRoot(C_MAJ, flat7)).toBe('B♭');
  expect(chordSymbolOf(C_MAJ, flat7)).toBe('B♭');
  expect(numeralOf(C_MAJ, flat7)).toBe('♭VII');
});

test('every chord root a progression can reach is a known spelled root', () => {
  const degs: Deg[] = [1, 2, 3, 4, 5, 6, 7].flatMap((degree) => [
    { degree },
    { degree, alter: -1 as const },
    { degree, alter: 1 as const },
  ]);
  const missing = new Set<string>();
  for (const root of ROOTS)
    for (const tonality of ['major', 'minor'] as const)
      for (const deg of degs)
        for (const of of [undefined, ...degs]) {
          const name = chordRoot({ root, tonality }, { ...deg, quality: 'major', of });
          if (!SPELLED_ROOTS.has(name)) missing.add(name);
        }
  expect([...missing]).toEqual([]);
  expect(SPELLED_ROOTS.size).toBe(84); // 7 letters × alterations -6..5, nothing looser
});

test('minor keys use natural-minor degrees — VII/VI carry no flat', () => {
  // Andalusian i VII VI V in A minor: VII=G, VI=F, V=E (major, the ♯7 exception).
  expect(chordSymbolOf(A_MIN, { degree: 7, quality: 'major' })).toBe('G');
  expect(chordSymbolOf(A_MIN, { degree: 6, quality: 'major' })).toBe('F');
  expect(numeralOf(A_MIN, { degree: 7, quality: 'major' })).toBe('VII');
});

test("an of-target's own degree reads against the key tonality", () => {
  // V7/III in A minor targets C (Aeolian ♭3), not C♯ — only the outer degree is relative.
  const v7ofIII: Chord = { degree: 5, quality: 'dom7', of: { degree: 3 } };
  expect(chordRoot(A_MIN, v7ofIII)).toBe('G'); // degree 5 above C
  expect(numeralOf(A_MIN, v7ofIII)).toBe('V7/III');
});

test('numerals are cased by the minor-3rd rule, m dropped only for the bare triad', () => {
  expect(numeralOf(C_MAJ, { degree: 6, quality: 'minor' })).toBe('vi'); // bare m dropped
  expect(numeralOf(C_MAJ, { degree: 2, quality: 'min7' })).toBe('iim7'); // m7 kept
  expect(numeralOf(C_MAJ, { degree: 2, quality: 'm7♭5' })).toBe('iim7♭5');
  expect(numeralOf(C_MAJ, { degree: 7, quality: 'dim' })).toBe('vii°');
  expect(numeralOf(C_MAJ, { degree: 2, quality: 'sus4' })).toBe('IIsus4'); // no 3rd → upper
});

// ---- parent scale inference (spec §3, cross-cutting build notes) ----------------

const prog = (key: Key, chords: Chord[]): Progression => ({ key, chords });
const maj = (degree: number, alter?: -1 | 1): Chord => ({ degree, quality: 'major', alter });
const dom7 = (degree: number, of?: number): Chord =>
  ({ degree, quality: 'dom7', ...(of ? { of: { degree: of } } : {}) });

test('I ♭VII IV in C major → C Mixolydian, zero exceptions', () => {
  const a = inferParent(prog(C_MAJ, [maj(1), maj(7, -1), maj(4)]))!;
  expect(a.name).toBe('C Mixolydian');
  expect(a.exceptions.size).toBe(0);
});

test('i IV in D minor → D Dorian (modal naming, not "D minor")', () => {
  const a = inferParent(prog({ root: 'D', tonality: 'minor' }, [
    { degree: 1, quality: 'minor' },
    maj(4),
  ]))!;
  expect(a.name).toBe('D Dorian');
});

test('I IV iv I → C Ionian, one exception A♭ for A — Ionian ties Mixolydian at 14, wins on SCALES order', () => {
  // Both score 14 (no chord contains the 7th degree that separates them); Ionian
  // wins only because 'Major (Ionian)' is declared first in SCALES. Reordering
  // SCALES silently flips this.
  const a = inferParent(prog(C_MAJ, [maj(1), maj(4), { degree: 4, quality: 'minor' }, maj(1)]))!;
  expect(a.name).toBe('C Ionian');
  // The Scale bridge (TICKET-027) carries scaleKey, a real SCALES key — "Solo on C
  // Ionian" must land on 'Major (Ionian)', not the modal label.
  expect(a.scaleKey).toBe('Major (Ionian)');
  expect(a.exceptions.size).toBe(1);
  const [alt] = a.exceptions.get(2)!;
  expect([alt.play.name, alt.insteadOf.name]).toEqual(['A♭', 'A']);
});

test('I V7/V V7 I → C Ionian, F♯ for F, labelled secondary dominant — Ionian ties Lydian at 18', () => {
  // Ionian and Lydian both score 18: Lydian buys the D7's F♯ and loses the G7's F
  // for the same weight. Ionian wins on SCALES declaration order.
  const a = inferParent(prog(C_MAJ, [maj(1), dom7(5, 5), dom7(5), maj(1)]))!;
  expect(a.name).toBe('C Ionian');
  const [alt] = a.exceptions.get(1)!;
  expect([alt.play.name, alt.insteadOf.name, alt.interval]).toEqual(['F♯', 'F', '♯4']);
  expect(a.labels[1]).toBe('secondary dominant of V');
});

test('only a chord with both ♭3 and ♭5 is a secondary leading-tone chord (TICKET-037)', () => {
  const label = (degree: number, quality: Chord['quality']) =>
    inferParent(prog(C_MAJ, [maj(1), { degree, quality, of: { degree: 5 } }, dom7(5), maj(1)]))!.labels[1];
  expect(label(5, '7♭5')).toBe('secondary dominant of V');
  for (const quality of ['dim', 'dim7', 'm7♭5']) {
    expect(label(7, quality), quality).toBe('secondary leading-tone chord of V');
  }
});

test('12-bar blues → Mixolydian, not Ionian', () => {
  const blues = [dom7(1), dom7(1), dom7(1), dom7(1), dom7(4), dom7(4), dom7(1), dom7(1), dom7(5), dom7(4), dom7(1), dom7(5)];
  expect(inferParent(prog(C_MAJ, blues))!.name).toBe('C Mixolydian');
});

test('the parent scale comes from a fixed list of nine, in tie-break order (TICKET-042)', () => {
  expect(PARENT_SCALES).toEqual([
    'Major (Ionian)',
    'Dorian',
    'Phrygian',
    'Lydian',
    'Mixolydian',
    'Natural minor (Aeolian)',
    'Locrian',
    'Harmonic minor',
    'Melodic minor (asc.)',
  ]);
});

test('I ♭II → C Ionian, though Phrygian dominant would hold every note (TICKET-042)', () => {
  // Ionian, Phrygian and others tie at 6 of 8; Phrygian dominant would score all 8.
  expect(inferParent(prog(C_MAJ, [maj(1), maj(2, -1)]))!.scaleKey).toBe('Major (Ionian)');
});

test('empty progression runs no inference', () => {
  expect(inferParent(prog(C_MAJ, []))).toBeNull();
});

test('presets render the numerals the spec table lists, in the right tonality', () => {
  const numerals = (name: string) => {
    const p = PRESET_PROGRESSIONS.find((x) => x.name === name)!;
    // Rendered against any root; the numeral is root-agnostic.
    const key: Key = { root: 'C', tonality: p.tonality };
    return p.chords.map((ch) => numeralOf(key, ch)).join(' ');
  };
  expect(numerals('ii–V–I')).toBe('iim7 V7 Imaj7');
  expect(numerals('Mixolydian rock')).toBe('I ♭VII IV');
  expect(numerals('Borrowed iv')).toBe('I IV iv I');
  expect(numerals('Secondary dominant')).toBe('I V7/V V7 I');
  expect(numerals('Andalusian cadence')).toBe('i VII VI V'); // natural-minor degrees, no flat
  expect(numerals('Minor ii–V–i')).toBe('iim7♭5 V7 i');
  expect(PRESET_PROGRESSIONS.find((x) => x.name === '12-bar blues')!.chords).toHaveLength(12);
  expect(PRESET_PROGRESSIONS).toHaveLength(10);
});

// ---- typed-symbol back-analysis (spec §1, TICKET-023) ---------------------------

test('the typed letter picks the degree — C♯ is ♯I, D♭ is ♭II in C major', () => {
  expect(parseChord(C_MAJ, 'C♯')).toEqual({ degree: 1, quality: 'major', alter: 1 });
  expect(parseChord(C_MAJ, 'D♭')).toEqual({ degree: 2, quality: 'major', alter: -1 });
  // ASCII accidentals are accepted too.
  expect(parseChord(C_MAJ, 'C#')).toEqual({ degree: 1, quality: 'major', alter: 1 });
});

test('back-analysis round-trips through the symbol', () => {
  const cases: Chord[] = [
    { degree: 2, quality: 'min7' },
    { degree: 5, quality: 'dom7' },
    { degree: 7, quality: 'major', alter: -1 },
    { degree: 2, quality: 'm7♭5' },
    { degree: 1, quality: 'maj7' },
  ];
  for (const ch of cases) {
    expect(parseChord(C_MAJ, chordSymbolOf(C_MAJ, ch))).toEqual(ch);
  }
});

test('every chord type round-trips through its symbol, so it can be typed (TICKET-037)', () => {
  for (const quality of Object.keys(CHORDS) as Chord['quality'][]) {
    const ch: Chord = { degree: 5, quality };
    expect(parseChord(C_MAJ, chordSymbolOf(C_MAJ, ch)), quality).toEqual(ch);
  }
});

test('an unsupported suffix parses to null (the caller warns, stores nothing)', () => {
  expect(parseChord(C_MAJ, 'Cmaj13')).toBeNull();
  expect(parseChord(C_MAJ, 'G7♭9♯5')).toBeNull();
  expect(parseChord(C_MAJ, 'Fm6/9')).toBeNull();
});

test('every chord type round-trips on a flat root too (TICKET-037)', () => {
  for (const quality of Object.keys(CHORDS) as Chord['quality'][]) {
    const ch: Chord = { degree: 7, quality, alter: -1 };
    expect(parseChord(C_MAJ, chordSymbolOf(C_MAJ, ch)), quality).toEqual(ch);
  }
});

test.each<[string, Chord['quality']]>([
  ['CM7', 'maj7'],
  ['CMaj7', 'maj7'],
  ['CΔ', 'maj7'],
  ['CΔ7', 'maj7'],
  ['Cmin', 'minor'],
  ['C-', 'minor'],
  ['Cmin7', 'min7'],
  ['C-7', 'min7'],
  ['Cø', 'm7♭5'],
  ['Cø7', 'm7♭5'],
  ['C69', '6/9'],
  ['C7alt', '7♯9'],
  ['C7(b9)', '7♭9'],
  ['C7(♭9)', '7♭9'],
  ['C7(#9)', '7♯9'],
  ['Cm(maj7)', 'mMaj7'],
  // The prefixes combine with the other suffixes.
  ['C-9', 'm9'],
  ['Cmin9', 'm9'],
  ['CM9', 'maj9'],
  ['Cm7(b5)', 'm7♭5'],
  ['C-(maj7)', 'mMaj7'],
])('the common spelling %s is read as %s (TICKET-037)', (symbol, quality) => {
  expect(parseChord(C_MAJ, symbol)).toEqual({ degree: 1, quality });
});

// The spellings of the ticket's goal, where the root is not C.
test.each<[string, Chord]>([
  ['A-7', { degree: 6, quality: 'min7' }],
  ['Bø', { degree: 7, quality: 'm7♭5' }],
  ['G7(b9)', { degree: 5, quality: '7♭9' }],
  ['Bbm7(b5)', { degree: 7, quality: 'm7♭5', alter: -1 }],
  [' f#-(maj7) ', { degree: 4, quality: 'mMaj7', alter: 1 }],
])('%s is read with its own root (TICKET-037)', (symbol, chord) => {
  expect(parseChord(C_MAJ, symbol)).toEqual(chord);
});

test.each<[string, Chord['quality']]>([
  ['Cdim7', 'dim7'],
  ['Cdim', 'dim'],
  ['Caug', 'aug'],
  ['Cm7b5', 'm7♭5'],
  ['C7#9', '7♯9'],
  ['cm7', 'min7'],
  ['Cmaj7 (shell)', 'maj7 shell'],
  ['C7 (shell)', 'dom7 shell'],
  ['Cm7 (shell)', 'min7 shell'],
])('%s is still read as %s', (symbol, quality) => {
  expect(parseChord(C_MAJ, symbol)).toEqual({ degree: 1, quality });
});

test.each(['Fm6/9', 'Cmaj13', 'G7♭9♯5', 'C7(b9', 'C(shell)', 'CM', 'Cmaj'])(
  '%s stays outside the vocabulary (TICKET-037)',
  (symbol) => {
    expect(parseChord(C_MAJ, symbol)).toBeNull();
  },
);

// ---- voicing chain (spec §5, TICKET-024) ----------------------------------------

const STD = PRESET_TUNINGS[0];

test('guide voices resolve for all 33 qualities by the priority rule', () => {
  const g = (q: Chord['quality']) => guideVoices(C_MAJ, { degree: 1, quality: q });
  expect(g('major')).toHaveLength(2); // 3rd, then 5th (no 7th)
  expect(g('maj7')).toEqual([notePc('E'), notePc('B')]); // 3rd, 7th
  // sus4 has no 3rd at all → 5th + root, never nothing.
  expect(g('sus4')).toEqual([notePc('G'), notePc('C')]);
  expect(g('sus2')).toEqual([notePc('G'), notePc('C')]);
  expect(Object.keys(CHORDS)).toHaveLength(33);
  for (const q of Object.keys(CHORDS) as Chord['quality'][]) {
    expect(guideVoices(C_MAJ, { degree: 1, quality: q }).length).toBeGreaterThanOrEqual(2);
  }
});

test('the chain resolves ii–V–I smoothly — every guide voice sounds, movement stays tiny', () => {
  const prog: Progression = {
    key: C_MAJ,
    chords: [{ degree: 2, quality: 'min7' }, { degree: 5, quality: 'dom7' }, { degree: 1, quality: 'maj7' }],
  };
  const v = solveChain(prog, STD);
  expect(v).toHaveLength(3);
  // Every candidate that survives the filter sounds both guide voices — no line
  // is left without an anchor (§5).
  v.forEach((voicing, i) => {
    expect(guideCells(STD, voicing.frets, guideVoices(prog.key, prog.chords[i])).every((c) => c !== null)).toBe(true);
  });
  // 7th-falls-to-3rd and its neighbour emerge from minimising: each change moves the
  // guide voices barely at all.
  const total = guideMove(STD, v[0].frets, guideVoices(prog.key, prog.chords[0]), v[1].frets, guideVoices(prog.key, prog.chords[1]))
    + guideMove(STD, v[1].frets, guideVoices(prog.key, prog.chords[1]), v[2].frets, guideVoices(prog.key, prog.chords[2]));
  expect(total).toBeLessThanOrEqual(3);
});

test('a pin is a fixed column — the chain honours it and echoes pinned', () => {
  const pin = [null, null, 9, 10, 8, 10] as (number | null)[];
  const prog: Progression = {
    key: C_MAJ,
    chords: [{ degree: 2, quality: 'min7' }, { degree: 5, quality: 'dom7', pin }, { degree: 1, quality: 'maj7' }],
  };
  const v = solveChain(prog, STD);
  expect(v[1].frets).toEqual(pin);
  expect(v.map((x) => x.pinned)).toEqual([false, true, false]);
});

test('every candidate voicing sounds all required tones (TICKET-037)', () => {
  // On a bass the guide voices alone would let through a Cm7♭5 without its ♭5.
  const bass: Tuning = { strings: [28, 33, 38, 43].map(pitchFromMidi) };
  const cases: [Tuning, Chord['quality']][] = [[STD, 'maj7 shell'], [STD, 'dom7'], [bass, 'm7♭5']];
  for (const [tuning, quality] of cases) {
    const candidates = chordCandidates(tuning, C_MAJ, { degree: 1, quality });
    expect(candidates.length, quality).toBeGreaterThan(0);
    for (const frets of candidates) {
      const pcs = frets.flatMap((f, s) => (f === null ? [] : [fretMidi(tuning, s, f) % 12]));
      expect(pcs, `${quality} ${frets.join('-')}`).toEqual(expect.arrayContaining(requiredTones('C', quality)));
    }
  }
});

// Pins that stop fitting (TICKET-032 §5).
const DADGAD = PRESET_TUNINGS.find((t) => t.name === 'DADGAD')!;
const SEVEN = PRESET_TUNINGS.find((t) => t.name === '7-string standard')!;
const C_MIN: Key = { root: 'C', tonality: 'minor' };
const G7_PIN = [null, null, 9, 10, 8, 10]; // B F G D in standard tuning
const EM_PIN = [0, 2, 2, 0, 0, 0];
const pinnedG7 = (pin: (number | null)[]): Progression =>
  prog(C_MAJ, [{ degree: 2, quality: 'min7' }, { ...dom7(5), pin }, { degree: 1, quality: 'maj7' }]);
const pinnedIii = (key: Key): Progression =>
  prog(key, [maj(1), { degree: 3, quality: 'minor', pin: EM_PIN }, maj(4)]);

/** An automatic voicing: right width, the root sounds, nothing foreign does. */
function expectAuto(v: Voicing, p: Progression, i: number, tuning: Tuning) {
  expect(v.pinned).toBe(false);
  expect(v.frets).toHaveLength(tuning.strings.length);
  const sounded = v.frets.flatMap((f, s) => (f === null ? [] : [fretMidi(tuning, s, f) % 12]));
  const tones = chordNotesOf(p.key, p.chords[i]).map((n) => n.pc);
  expect(sounded).toContain(notePc(chordRoot(p.key, p.chords[i])));
  expect(sounded.filter((pc) => !tones.includes(pc))).toEqual([]);
}

test.each([
  ['tuning', pinnedG7(G7_PIN), pinnedG7(G7_PIN), DADGAD],
  ['string-count', pinnedG7(G7_PIN), pinnedG7(G7_PIN), SEVEN],
  ['tonality', pinnedIii(C_MAJ), pinnedIii(C_MIN), STD],
])('a pin gone stale after a %s change is ignored, and works again once reverted', (_, before, after, tuning) => {
  const pin = before.chords[1].pin;
  expect(solveChain(before, STD)[1]).toEqual({ frets: pin, pinned: true });

  const untouched = structuredClone(after);
  expectAuto(solveChain(after, tuning)[1], after, 1, tuning);
  expect(after).toEqual(untouched); // the pin stays on the chord

  after.key = before.key;
  expect(solveChain(after, STD)[1]).toEqual({ frets: pin, pinned: true });
});

test.each([
  ['a fret above the neck', [null, null, 9, 10, 8, 34]],
  ['a fret below the nut', [null, null, 9, 10, 8, -2]],
  ['a fractional fret', [null, null, 9, 10, 8, 10.5]],
  ['a note foreign to the chord', [null, null, 10, 9, 8, 8]], // C E G C
  ['no root', [null, null, 9, 10, null, 10]], // B F D
  ['every string muted', [null, null, null, null, null, null]],
  ['a fret one past the last', [25, null, null, 0, null, null]], // F G, chord tones
  ['one string too many', [null, null, 9, 10, 8, 10, null]],
])('a pin with %s is ignored', (_, pin) => {
  const p = pinnedG7(pin);
  expectAuto(solveChain(p, STD)[1], p, 1, STD);
});

test('a pin need not hold every chord tone, and the last fret is still on the neck', () => {
  for (const pin of [[3, null, 3, 4, null, null], [null, null, null, 24, null, null]]) {
    expect(solveChain(pinnedG7(pin), STD)[1]).toEqual({ frets: pin, pinned: true });
  }
});

test('pins transpose by the nearest signed interval, rescued by ±12', () => {
  expect(keyShift('C', 'B')).toBe(-1); // not +11
  // −1 takes fret 0 below the nut, but the +12 octave retry rescues the whole shape.
  const prog: Progression = { key: { root: 'C', tonality: 'major' }, chords: [{ degree: 1, quality: 'major', pin: [null, null, 0, 2, 1, 0] }] };
  expect(shiftPins(prog, keyShift('C', 'B'), STD)).toEqual([]);
  // shift −1 fails at the nut, so the +12 retry applies: net +11.
  expect(prog.chords[0].pin).toEqual([null, null, 11, 13, 12, 11]);
});

test('a pin too wide to octave-shift drops to auto with its index reported', () => {
  // Span 19 frets: no single octave shift keeps both ends on the neck.
  const prog: Progression = { key: { root: 'C', tonality: 'major' }, chords: [{ degree: 1, quality: 'major', pin: [1, null, null, null, null, 20] }] };
  expect(shiftPins(prog, -2, STD)).toEqual([0]);
  expect(prog.chords[0].pin).toBeUndefined();
});

// Frets count from the capo, so the neck ends earlier (TICKET-041).
const CAPO_5: Tuning = { ...STD, capo: 5 };
const RAISED_5: Tuning = { strings: STD.strings.map((p) => pitchFromMidi(midiOf(p) + 5)) };
const lowString = (fret: number) => [fret, null, null, null, null, null];

test('with capo 5 a pin may use fret 19 and not 20', () => {
  // The low string sounds E at fret 19 and F at fret 20: the roots of these chords.
  const em: Chord = { degree: 3, quality: 'minor', pin: lowString(19) };
  const f: Chord = { degree: 4, quality: 'major', pin: lowString(20) };
  expect(pinFits(CAPO_5, C_MAJ, em)).toBe(true);
  expect(pinFits(CAPO_5, C_MAJ, f)).toBe(false);
  expect(pinFits(RAISED_5, C_MAJ, f)).toBe(true);
});

test('with capo 5 a transposed pin stays at or below fret 19, or is dropped', () => {
  const shifted = (pin: (number | null)[], shift: number, tuning: Tuning) => {
    const p: Progression = { key: C_MAJ, chords: [{ degree: 1, quality: 'major', pin }] };
    return { dropped: shiftPins(p, shift, tuning), pin: p.chords[0].pin };
  };
  expect(shifted(lowString(18), 1, CAPO_5)).toEqual({ dropped: [], pin: lowString(19) });
  expect(shifted(lowString(18), 2, CAPO_5)).toEqual({ dropped: [], pin: lowString(8) });
  expect(shifted(lowString(18), 2, STD)).toEqual({ dropped: [], pin: lowString(20) });
  const wide = [7, null, null, null, null, 19];
  expect(shifted(wide, 1, CAPO_5)).toEqual({ dropped: [0], pin: undefined });
  expect(shifted(wide, 1, STD)).toEqual({ dropped: [], pin: [8, null, null, null, null, 20] });
});

test('with capo 5 the chain has no candidate above fret 19 and sounds the chords of the key', () => {
  const p = prog(C_MAJ, [{ degree: 2, quality: 'min7' }, dom7(5), { degree: 1, quality: 'maj7' }]);
  const top = (tuning: Tuning) =>
    Math.max(...p.chords.flatMap((c) => chordCandidates(tuning, C_MAJ, c).flat()).map((f) => f ?? 0));
  expect(top(CAPO_5)).toBeLessThanOrEqual(19);
  expect(top(RAISED_5)).toBeGreaterThan(19);
  solveChain(p, CAPO_5).forEach((v, i) => expectAuto(v, p, i, CAPO_5));
});

test.each(PRESET_TUNINGS.filter((t) => instrumentFor(t) === 'bass').map((t) => [t.name, t] as const))(
  'the chain gives one fret per string for each chord on %s (TICKET-043)',
  (_, tuning) => {
    for (const root of ['C', 'E', 'F♯', 'B♭']) {
      const p = prog({ root, tonality: 'major' }, [
        { degree: 2, quality: 'min7' }, dom7(5), { degree: 1, quality: 'maj7' }, maj(4), { degree: 1, quality: '6/9' },
      ]);
      const chain = solveChain(p, tuning);
      expect(chain).toHaveLength(p.chords.length);
      chain.forEach((v, i) => expectAuto(v, p, i, tuning));
    }
  },
);

// ---- connection layers (spec §4.5, §6, TICKET-025) ------------------------------

test('forward layers: held tones get a cut ring, the rest of the next chord ghosts', () => {
  const ii: Chord = { degree: 2, quality: 'min7' }; // Dm7: D F A C
  const V: Chord = { degree: 5, quality: 'dom7' }; // G7: G B D F
  const dots = progressionDots(C_MAJ, ii, V, null, 0, ALL_LAYERS);
  // D (pc 2) and F (pc 5) are common → held into G7 → cut ring, not ghosts.
  expect(dots.get(notePc('D'))?.cutRing).toBe(true);
  expect(dots.get(notePc('F'))?.cutRing).toBe(true);
  // G and B are in G7 but not Dm7 → dashed ghosts.
  expect(dots.get(notePc('G'))?.outline).toBe(true);
  expect(dots.get(notePc('B'))?.outline).toBe(true);
  // A is a Dm7 tone not held → no cut ring.
  expect(dots.get(notePc('A'))?.cutRing).toBeFalsy();
});

test('a one-chord progression draws no ghosts and no cut rings', () => {
  const dots = progressionDots(C_MAJ, { degree: 2, quality: 'min7' }, undefined, null, 0, ALL_LAYERS);
  const vals = [...dots.values()];
  expect(vals.some((d) => d.outline)).toBe(false);
  expect(vals.some((d) => d.cutRing)).toBe(false);
});

test('layer toggles suppress their channel independently', () => {
  const ii: Chord = { degree: 2, quality: 'min7' };
  const V: Chord = { degree: 5, quality: 'dom7' };
  const noNext = progressionDots(C_MAJ, ii, V, null, 0, { ...ALL_LAYERS, next: false });
  expect([...noNext.values()].some((d) => d.outline || d.cutRing)).toBe(false);
});

test('scaleKeyOf inverts the modal display map', () => {
  expect(scaleKeyOf('Ionian')).toBe('Major (Ionian)');
  expect(scaleKeyOf('Aeolian')).toBe('Natural minor (Aeolian)');
  expect(scaleKeyOf('Dorian')).toBe('Dorian'); // passes through
});
