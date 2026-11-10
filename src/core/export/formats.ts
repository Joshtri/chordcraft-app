import { isSectionLabel, normalizeSectionLabel } from '../section';
import { toTwoLineText } from '../sheet';
import { clampCapo, UNTITLED, type SongData } from '../song';
import { hasBracketChords, importChordSheet } from '../ugImport';

/** A safe file name from a song title: "Morning Light" → "morning-light". */
export function fileBaseName(title: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'song';
}

/** ChordPro file (.cho): metadata directives followed by the bracket source. */
export function toChordPro(song: SongData): string {
  const head = [`{title: ${song.title}}`];
  if (song.artist) head.push(`{artist: ${song.artist}}`);
  if (song.key) head.push(`{key: ${song.key.split('/')[0]}}`);
  if (song.capo) head.push(`{capo: ${song.capo}}`);
  const body = song.source
    .split('\n')
    .map((line) => (isSectionLabel(line) ? `{comment: ${normalizeSectionLabel(line)}}` : line));
  return [...head, '', ...body].join('\n').trimEnd() + '\n';
}

/** Plain text with chords above the lyrics. */
export function toPlainText(song: SongData): string {
  const meta = [song.artist, song.key && `Key ${song.key}`, song.capo ? `Capo ${song.capo}` : '']
    .filter(Boolean)
    .join(' · ');
  return [song.title, meta, '', toTwoLineText(song.source)].filter((l, i) => i !== 1 || l).join('\n').trimEnd() + '\n';
}

const DIRECTIVE_RE = /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i;

const SECTION_DIRECTIVES: Record<string, string> = {
  start_of_chorus: 'Chorus',
  soc: 'Chorus',
  start_of_verse: 'Verse',
  sov: 'Verse',
  start_of_bridge: 'Bridge',
  sob: 'Bridge',
};

/**
 * Reads a ChordPro or plain chord-sheet file. Plain "chords above lyrics" text is
 * converted to bracket chords automatically.
 */
export function parseChordSheetFile(text: string, fileName = ''): SongData {
  const song: SongData = { title: '', artist: '', key: 'G', capo: 0, source: '' };
  const body: string[] = [];

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const m = DIRECTIVE_RE.exec(raw);
    if (!m) {
      body.push(raw);
      continue;
    }
    const name = m[1].toLowerCase();
    const value = (m[2] ?? '').trim();
    if (name === 'title' || name === 't') song.title = value;
    else if (name === 'artist' || name === 'subtitle' || name === 'st' || name === 'a') song.artist ||= value;
    else if (name === 'key') song.key = normalizeKey(value) ?? song.key;
    else if (name === 'capo') song.capo = clampCapo(value);
    else if (name === 'comment' || name === 'c' || name === 'comment_italic' || name === 'ci') body.push(value);
    else if (SECTION_DIRECTIVES[name]) body.push(value || SECTION_DIRECTIVES[name]);
    // other directives (end_of_chorus, tempo, …) are dropped
  }

  const joined = body.join('\n').replace(/^\n+/, '');
  song.source = hasBracketChords(joined) ? joined.trimEnd() : importChordSheet(joined);
  song.title ||= fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || UNTITLED;
  return song;
}

const KEY_NAMES: Record<string, string> = {
  C: 'C', 'C#': 'C#/Db', Db: 'C#/Db', D: 'D', 'D#': 'D#/Eb', Eb: 'D#/Eb', E: 'E', F: 'F',
  'F#': 'F#/Gb', Gb: 'F#/Gb', G: 'G', 'G#': 'G#/Ab', Ab: 'G#/Ab', A: 'A', 'A#': 'A#/Bb', Bb: 'A#/Bb', B: 'B',
};

/** "Bbm" → "A#/Bb"; null if not a key. Minor keys map to their root. */
function normalizeKey(value: string): string | null {
  const m = /^([A-G](?:#|b)?)/.exec(value.trim());
  return m ? (KEY_NAMES[m[1]] ?? null) : null;
}
