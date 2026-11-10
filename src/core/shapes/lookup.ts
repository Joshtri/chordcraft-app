import { parseChord } from '../chord';
import { noteIndex, spellNote } from '../notes';
import type { ChordDb, ChordShape, ShapeLookup } from './types';

/** chords-db names its keys like this. */
const DB_KEYS = ['C', 'Csharp', 'D', 'Eb', 'E', 'F', 'Fsharp', 'G', 'Ab', 'A', 'Bb', 'B'];
/** How chords-db spells bass notes in slash suffixes ("/F#", "/Bb", "/G#"). */
const DB_BASS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

/** Chord quality as written in songs → chords-db suffix. */
const SUFFIX: Record<string, string> = {
  '': 'major', M: 'major', maj: 'major',
  m: 'minor', min: 'minor',
  '6': '6', '69': '69', '7': '7', '9': '9', '11': '11', '13': '13',
  maj7: 'maj7', M7: 'maj7', maj9: 'maj9', M9: 'maj9', maj11: 'maj11', maj13: 'maj13',
  m6: 'm6', min6: 'm6', m69: 'm69', m7: 'm7', min7: 'm7', m9: 'm9', min9: 'm9', m11: 'm11', min11: 'm11',
  mmaj7: 'mmaj7', mMaj7: 'mmaj7', mM7: 'mmaj7', mmaj9: 'mmaj9', mMaj9: 'mmaj9', mM9: 'mmaj9', mmaj11: 'mmaj11',
  dim: 'dim', '°': 'dim', dim7: 'dim7', '°7': 'dim7',
  aug: 'aug', '+': 'aug', aug7: 'aug7', '7aug': 'aug7', '+7': 'aug7', '7#5': 'aug7', '9#5': 'aug9', aug9: 'aug9',
  sus: 'sus4', sus4: 'sus4', '4': 'sus4', sus2: 'sus2', '2': 'sus2',
  '7sus': '7sus4', '7sus4': '7sus4',
  add9: 'add9', add2: 'add9', madd9: 'madd9', madd2: 'madd9',
  m7b5: 'm7b5', min7b5: 'm7b5', ø: 'm7b5',
  '7b5': '7b5', '7b9': '7b9', '7#9': '7#9', '9b5': '9b5', '9#11': '9#11',
  maj7b5: 'maj7b5', 'maj7#5': 'maj7#5', mmaj7b5: 'mmaj7b5',
};

/** Qualities we map to a close relative; worth telling the player. */
const APPROXIMATE: Record<string, string> = {
  '2': 'sus2', '4': 'sus4', sus: 'sus4', add2: 'add9', madd2: 'madd9',
};

function suffixLabel(suffix: string): string {
  if (suffix === 'major') return '';
  if (suffix === 'minor') return 'm';
  return suffix;
}

function entriesFor(db: ChordDb, root: string) {
  const i = noteIndex(root);
  return i < 0 ? undefined : db.chords[DB_KEYS[i]];
}

function positionsFor(db: ChordDb, root: string, suffix: string): ChordShape[] {
  return entriesFor(db, root)?.find((e) => e.suffix === suffix)?.positions ?? [];
}

/** Power chord (root + fifth), generated because chords-db has none. */
export function powerChordShapes(root: string): ChordShape[] {
  const pc = noteIndex(root);
  if (pc < 0) return [];
  const shapes: ChordShape[] = [];
  // root on the low E string (E = 4), then on the A string (A = 9)
  for (const [stringIndex, openPc] of [[0, 4], [1, 9]] as const) {
    const fret = (pc - openPc + 12) % 12;
    const abs = [-1, -1, -1, -1, -1, -1];
    abs[stringIndex] = fret;
    abs[stringIndex + 1] = fret + 2;
    abs[stringIndex + 2] = fret + 2;
    shapes.push(toRelative(abs, fret === 0 ? [0, 1, 2] : [1, 3, 4], stringIndex));
  }
  return shapes;
}

function toRelative(abs: number[], fingers3: number[], firstString: number): ChordShape {
  const played = abs.filter((f) => f > 0);
  const max = Math.max(0, ...played);
  const baseFret = max > 4 ? Math.min(...played) : 1;
  const frets = abs.map((f) => (f <= 0 ? f : f - baseFret + 1));
  const fingers = abs.map(() => 0);
  fingers[firstString] = fingers3[0];
  fingers[firstString + 1] = fingers3[1];
  fingers[firstString + 2] = fingers3[2];
  return { frets, fingers, barres: [], baseFret };
}

/** Finds diagram shapes for any chord name, falling back to a simpler chord when needed. */
export function findShapes(db: ChordDb, name: string): ShapeLookup {
  const chord = parseChord(name);
  if (!chord) {
    return { shownAs: name, shapes: [], exact: false, note: `"${name}" is not a chord name I can read.` };
  }
  const { root, quality, bass } = chord;
  const suffix = SUFFIX[quality];
  const isMinorish = quality.startsWith('m') && !quality.startsWith('maj');
  const baseSuffix = isMinorish ? 'minor' : 'major';

  // 1. slash chords that chords-db knows (C/E, Am/G …)
  if (bass && (suffix === 'major' || suffix === 'minor')) {
    const bassName = DB_BASS[noteIndex(bass)];
    const slash = (suffix === 'minor' ? 'm/' : '/') + bassName;
    const shapes = positionsFor(db, root, slash);
    if (shapes.length) return { shownAs: name, shapes, exact: true };
  }

  // 2. power chords
  if (quality === '5') {
    return {
      shownAs: name,
      shapes: powerChordShapes(root),
      exact: !bass,
      note: bass ? `Play ${root}5 with ${bass} as the lowest note.` : undefined,
    };
  }

  // 3. the chord itself
  if (suffix) {
    const shapes = positionsFor(db, root, suffix);
    if (shapes.length) {
      const shownAs = root + suffixLabel(suffix);
      const notes: string[] = [];
      if (APPROXIMATE[quality]) notes.push(`${root}${quality} is shown as ${shownAs}.`);
      if (bass) notes.push(`Play it with ${bass} as the lowest note.`);
      return {
        shownAs: bass ? `${shownAs}/${bass}` : shownAs,
        shapes,
        exact: !bass,
        note: notes.join(' ') || undefined,
      };
    }
  }

  // 4. fall back to the plain major/minor chord
  const shapes = positionsFor(db, root, baseSuffix);
  const shownAs = root + suffixLabel(baseSuffix);
  return {
    shownAs,
    shapes,
    exact: false,
    note: `No diagram for ${name} yet. Showing ${shownAs}, the basic chord underneath. ${name} is an advanced voicing.`,
  };
}

/** Root spelled for buttons: keeps flats if the chord used flats. */
export function rootChoices(preferFlats: boolean): string[] {
  return Array.from({ length: 12 }, (_, i) => spellNote(i, preferFlats));
}
