import { createSong, EXAMPLE_SONG, type Song, type SongData } from '../core/song';
import { db, migrateLegacyDatabase } from './db';

export function getSong(id: string): Promise<Song | undefined> {
  return db.songs.get(id);
}

export async function addSongs(data: Partial<SongData>[]): Promise<Song[]> {
  const songs = data.map((d) => createSong(d));
  await db.songs.bulkAdd(songs);
  return songs;
}

/**
 * Saves edits to an existing song. Uses update (not put) so a late autosave can
 * never bring back a song that was just deleted.
 */
export async function saveSong(song: Song): Promise<void> {
  const { id, ...changes } = song;
  await db.songs.update(id, changes);
}

export function deleteSong(id: string): Promise<void> {
  return db.songs.delete(id);
}

let seeding: Promise<void> | null = null;

/** Adds the example song the very first time the app opens. */
export function ensureFirstRunSong(): Promise<void> {
  seeding ??= (async () => {
    await migrateLegacyDatabase();
    const seededKey = 'chordcraft:seeded';
    let seeded = false;
    try {
      seeded = localStorage.getItem(seededKey) === '1';
    } catch {
      /* storage blocked: fall through to the count check */
    }
    if (seeded || (await db.songs.count()) > 0) return;
    await addSongs([EXAMPLE_SONG]);
    try {
      localStorage.setItem(seededKey, '1');
    } catch {
      /* ignore */
    }
  })();
  return seeding;
}
