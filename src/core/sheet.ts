import { isChord, transposeChord } from './chord';
import { isSectionLabel, normalizeSectionLabel } from './section';
import { isTabLine, parseTab, type TabBlock } from './tab';

/**
 * Song source format: a chord in square brackets right before the syllable it
 * belongs to, e.g. "[G]Morning [C]light". A line like "Chorus" is a section label.
 */

export interface ChordRef {
  name: string;
  /** Offset of the chord name inside the full source (after the "["). */
  start: number;
  /** Offset just past the chord name (before the "]"). */
  end: number;
  valid: boolean;
}

export interface Segment {
  chord: ChordRef | null;
  text: string;
}

export type SheetLine =
  | { kind: 'blank' }
  | { kind: 'section'; label: string }
  | { kind: 'lyric'; segments: Segment[] }
  /** Two or more tab lines in a row. `start` is the block's offset in the source. */
  | { kind: 'tab'; tab: TabBlock; start: number };

const BRACKET_RE = /\[([^\]\n]+)\]/g;

export function parseSheet(source: string): SheetLine[] {
  const out: SheetLine[] = [];
  const all = source.split('\n');
  let offset = 0;
  for (let i = 0; i < all.length; i++) {
    const line = all[i];
    const lineStart = offset;
    offset += line.length + 1;

    if (isTabLine(line) && isTabLine(all[i + 1] ?? '')) {
      const block = [line];
      while (isTabLine(all[i + 1] ?? '')) {
        block.push(all[++i]);
        offset += all[i].length + 1;
      }
      out.push({ kind: 'tab', tab: parseTab(block), start: lineStart });
      continue;
    }
    if (line.trim() === '') {
      out.push({ kind: 'blank' });
      continue;
    }
    if (isSectionLabel(line)) {
      out.push({ kind: 'section', label: normalizeSectionLabel(line) });
      continue;
    }

    const matches = [...line.matchAll(BRACKET_RE)];
    if (matches.length === 0) {
      out.push({ kind: 'lyric', segments: [{ chord: null, text: line }] });
      continue;
    }

    const segments: Segment[] = [];
    const first = matches[0].index ?? 0;
    if (first > 0) segments.push({ chord: null, text: line.slice(0, first) });

    matches.forEach((m, k) => {
      const at = m.index ?? 0;
      const name = m[1];
      const textStart = at + m[0].length;
      const textEnd = k + 1 < matches.length ? (matches[k + 1].index ?? line.length) : line.length;
      segments.push({
        chord: {
          name,
          start: lineStart + at + 1,
          end: lineStart + at + 1 + name.length,
          valid: isChord(name),
        },
        text: line.slice(textStart, textEnd),
      });
    });
    out.push({ kind: 'lyric', segments });
  }
  return out;
}

/** Transposes every chord in the source. Section labels and non-chords stay as they are. */
export function transposeSource(source: string, semis: number): string {
  return source
    .split('\n')
    .map((line) =>
      isSectionLabel(line) ? line : line.replace(BRACKET_RE, (_, token: string) => `[${transposeChord(token, semis)}]`),
    )
    .join('\n');
}

/** Every valid chord in the order it is played, repeats included. */
export function chordSequence(source: string): ChordRef[] {
  return parseSheet(source).flatMap((line) =>
    line.kind === 'lyric' ? line.segments.flatMap((s) => (s.chord?.valid ? [s.chord] : [])) : [],
  );
}

/** Something song playback plays: a strummed chord, or a tab picked note by note. */
export type PlayItem =
  | { kind: 'chord'; chord: ChordRef; /** position in chordSequence() */ ordinal: number }
  | { kind: 'tab'; tab: TabBlock; /** which tab block, counting from the top */ ordinal: number; start: number };

/** Chords and tabs in the order they appear. */
export function playItems(source: string): PlayItem[] {
  const items: PlayItem[] = [];
  let chords = 0;
  let tabs = 0;
  for (const line of parseSheet(source)) {
    if (line.kind === 'tab') items.push({ kind: 'tab', tab: line.tab, ordinal: tabs++, start: line.start });
    if (line.kind !== 'lyric') continue;
    for (const s of line.segments) if (s.chord?.valid) items.push({ kind: 'chord', chord: s.chord, ordinal: chords++ });
  }
  return items;
}

/** Unique valid chord names in order of first appearance. */
export function collectChords(source: string): string[] {
  const seen = new Set<string>();
  for (const line of parseSheet(source)) {
    if (line.kind !== 'lyric') continue;
    for (const seg of line.segments) {
      if (seg.chord?.valid) seen.add(seg.chord.name);
    }
  }
  return [...seen];
}

/** Classic "chords above lyrics" text, as used on Ultimate Guitar. */
export function toTwoLineText(source: string): string {
  const out: string[] = [];
  for (const line of parseSheet(source)) {
    if (line.kind === 'blank') {
      out.push('');
      continue;
    }
    if (line.kind === 'section') {
      out.push(`[${line.label}]`);
      continue;
    }
    if (line.kind === 'tab') {
      out.push(...line.tab.lines);
      continue;
    }
    let chordLine = '';
    let lyricLine = '';
    for (const seg of line.segments) {
      if (seg.chord) {
        // keep at least one space between neighbouring chords
        if (chordLine.length > lyricLine.length) lyricLine = lyricLine.padEnd(chordLine.length);
        chordLine = chordLine.padEnd(lyricLine.length) + seg.chord.name + ' ';
      }
      lyricLine += seg.text;
    }
    chordLine = chordLine.trimEnd();
    if (chordLine) out.push(chordLine);
    if (lyricLine.trim()) out.push(lyricLine.trimEnd());
  }
  return out.join('\n');
}

/** Replaces a chord name inside the source (offsets from a ChordRef). */
export function replaceChordAt(source: string, ref: Pick<ChordRef, 'start' | 'end'>, name: string): string {
  return source.slice(0, ref.start) + name + source.slice(ref.end);
}

/** Removes a chord and its brackets from the source. */
export function removeChordAt(source: string, ref: Pick<ChordRef, 'start' | 'end'>): string {
  return source.slice(0, ref.start - 1) + source.slice(ref.end + 1);
}
