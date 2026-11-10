export interface Song {
  id: string;
  title: string;
  artist: string;
  /** One of KEYS, e.g. "G" or "A#/Bb". */
  key: string;
  /** 0–11 */
  capo: number;
  /** Lyrics with [chord] markers. */
  source: string;
  createdAt: number;
  updatedAt: number;
}

/** The parts of a song that travel in files. */
export type SongData = Pick<Song, 'title' | 'artist' | 'key' | 'capo' | 'source'>;

export const UNTITLED = 'Untitled song';

export function newId(): string {
  return crypto.randomUUID();
}

export function createSong(data: Partial<SongData> = {}): Song {
  const now = Date.now();
  return {
    id: newId(),
    title: data.title?.trim() || UNTITLED,
    artist: data.artist ?? '',
    key: data.key ?? 'G',
    capo: clampCapo(data.capo ?? 0),
    source: data.source ?? '',
    createdAt: now,
    updatedAt: now,
  };
}

export function clampCapo(n: unknown): number {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(11, Math.max(0, v)) : 0;
}

export const EXAMPLE_SONG: SongData = {
  title: 'Morning Practice (example)',
  artist: 'ChordCraft',
  key: 'G',
  capo: 0,
  source: [
    'Verse 1',
    '[G]Strumming in the morning [C]light',
    '[Em]Finding out the [D]chords are right',
    '[G]Paper full of [Cadd9]words I kept',
    '[Em7]Waking up the [Dsus4]song that [D]slept',
    '',
    'Chorus',
    '[C]This is just a [G/B]line to show',
    '[Am7]How the chords will [D]sit and flow',
    '[C]Click one if it\'s [G]wrong, and [D]fix it [G]here',
  ].join('\n'),
};
