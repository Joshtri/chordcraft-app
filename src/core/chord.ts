import { transposeNote } from './notes';

export interface Chord {
  root: string; // "G", "Bb"
  quality: string; // "", "m", "m7", "sus4", "add9" …
  bass: string | null; // "B" in G/B
}

const NOTE = '[A-G](?:#|b)?';
// Longest alternatives first so "mmaj7" is not read as "m" + "maj7".
const QUALITY =
  '(?:mmaj|mMaj|mM|maj|min|m|M)?' +
  '(?:2|4|5|69|6|7|9|11|13)?' +
  '(?:sus[24]?)?' +
  '(?:add(?:2|4|9|11|13))?' +
  '(?:dim7?|aug|\\+|°7?|ø)?' +
  '(?:[b#](?:5|9|11|13))*';

const CHORD_RE = new RegExp(`^(${NOTE})(${QUALITY})(?:/(${NOTE}))?$`);

/** Markers that sit on a chord line but are not chords. */
const CHORD_LINE_MARKERS = new Set(['N.C.', 'NC', 'N.C', '|', '||', '-', '/', '%']);
const REPEAT_RE = /^\(?x\d+\)?$/i;

export function parseChord(token: string): Chord | null {
  const m = CHORD_RE.exec(token);
  if (!m) return null;
  return { root: m[1], quality: m[2], bass: m[3] ?? null };
}

export function isChord(token: string): boolean {
  return CHORD_RE.test(token);
}

/** True for anything that may appear on a chord line: chords, N.C., bar lines, "x2". */
export function isChordLineToken(token: string): boolean {
  return isChord(token) || CHORD_LINE_MARKERS.has(token) || REPEAT_RE.test(token);
}

export function formatChord(c: Chord): string {
  return c.root + c.quality + (c.bass ? '/' + c.bass : '');
}

/** Transposes a chord token; anything that is not a chord is returned unchanged. */
export function transposeChord(token: string, semis: number): string {
  const c = parseChord(token);
  if (!c) return token;
  return formatChord({
    root: transposeNote(c.root, semis),
    quality: c.quality,
    bass: c.bass ? transposeNote(c.bass, semis) : null,
  });
}
