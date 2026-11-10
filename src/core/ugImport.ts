import { isChord, isChordLineToken } from './chord';
import { isSectionLabel, normalizeSectionLabel } from './section';
import { isTabLine } from './tab';

/**
 * Converts "chord line above lyric line" text (as copied from Ultimate Guitar or
 * most chord sites) into the bracket source format, keeping each chord over the
 * exact column it sat above.
 */

function tokens(line: string) {
  return [...line.matchAll(/\S+/g)].map((m) => ({ text: m[0], col: m.index ?? 0 }));
}

export function isChordLine(line: string): boolean {
  const toks = tokens(line);
  if (toks.length === 0) return false;
  const hits = toks.filter((t) => isChordLineToken(t.text)).length;
  return hits / toks.length >= 0.6;
}

function chordTokens(line: string) {
  return tokens(line).filter((t) => isChordLineToken(t.text));
}

function chordLineOnly(line: string): string {
  return chordTokens(line)
    .map((t) => `[${t.text}]`)
    .join(' ');
}

function mergeChordAndLyric(chordLine: string, lyricLine: string): string {
  const toks = chordTokens(chordLine);
  const chars = lyricLine.split('');
  // insert from the right so earlier columns stay valid
  for (let i = toks.length - 1; i >= 0; i--) {
    const { text, col } = toks[i];
    while (chars.length < col) chars.push(' ');
    chars.splice(col, 0, `[${text}]`);
  }
  return chars.join('').trimEnd();
}

/** Strips the markup Ultimate Guitar adds when copying its raw format. */
function cleanUltimateGuitarMarkup(text: string): string {
  return text.replace(/\[\/?(ch|tab)\]/g, '');
}

export function importChordSheet(text: string): string {
  const lines = cleanUltimateGuitarMarkup(text).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const out: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') {
      out.push('');
      continue;
    }
    if (isSectionLabel(line)) {
      out.push(normalizeSectionLabel(line));
      continue;
    }
    if (isChordLine(line)) {
      const next = lines[i + 1];
      if (isTabLine(next ?? '')) {
        // chord names written above a tab: keep them as they are, lined up with the tab
        out.push(line.trimEnd());
        continue;
      }
      if (next !== undefined && next.trim() !== '' && !isChordLine(next) && !isSectionLabel(next)) {
        out.push(mergeChordAndLyric(line, next));
        i++;
      } else {
        out.push(chordLineOnly(line));
      }
      continue;
    }
    out.push(line.trimEnd());
  }

  // collapse runs of blank lines
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * True for pasted text laid out like a chord site (chords on their own line
 * above the lyrics), which importChordSheet can turn into [bracket] chords.
 * Single-line pastes are left alone, so pasting "Am" between brackets still works.
 */
export function isChordsAboveLyrics(text: string): boolean {
  if (!/\r?\n/.test(text.trim()) || hasBracketChords(text)) return false;
  return text.split(/\r?\n/).some(isChordLine);
}

/** True when the text already uses [bracket] chords ("[Chorus]" does not count). */
export function hasBracketChords(text: string): boolean {
  for (const m of text.matchAll(/\[([^\]\n]+)\]/g)) if (isChord(m[1])) return true;
  return false;
}
