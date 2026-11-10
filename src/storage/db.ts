import Dexie, { type EntityTable } from 'dexie';
import type { Song } from '../core/song';
import { DEFAULT_STRUM } from '../core/strum';

export type ThemeSetting = 'system' | 'light' | 'dark';

export interface Settings {
  id: 'app';
  theme: ThemeSetting;
  /** Sheet text size in px */
  fontSize: number;
  leftHanded: boolean;
  showDiagrams: boolean;
  lastSongId: string | null;
  /** Song list hidden on wide windows */
  sidebarCollapsed: boolean;
  /** Share of the width the editor takes next to the chord sheet, 0.25–0.75 */
  splitRatio: number;
  /** Song playback speed, in beats per minute */
  playTempo: number;
  /** How many beats each chord lasts during song playback */
  beatsPerChord: number;
  /** Strumming pattern id from STRUM_PATTERNS */
  strumPattern: string;
}

export const DEFAULT_SPLIT_RATIO = 0.46;

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  theme: 'system',
  fontSize: 17,
  leftHanded: false,
  showDiagrams: true,
  lastSongId: null,
  sidebarCollapsed: false,
  splitRatio: DEFAULT_SPLIT_RATIO,
  playTempo: 80,
  beatsPerChord: 4,
  strumPattern: DEFAULT_STRUM,
};

const SCHEMA = {
  songs: 'id, updatedAt, title',
  settings: 'id',
};

class ChordCraftDb extends Dexie {
  songs!: EntityTable<Song, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor() {
    super('chordcraft');
    this.version(1).stores(SCHEMA);
  }
}

/** IndexedDB database. Works the same in browsers and in Tauri's window. */
export const db = new ChordCraftDb();

/** Database name the app used before it was renamed from Kunci Lirik. */
const LEGACY_DB_NAME = 'kunci-lirik';

let migrating: Promise<void> | null = null;

/** Moves songs and settings from the old "kunci-lirik" database, once. */
export function migrateLegacyDatabase(): Promise<void> {
  migrating ??= (async () => {
    if (!(await Dexie.exists(LEGACY_DB_NAME))) return;
    const legacy = new Dexie(LEGACY_DB_NAME);
    legacy.version(1).stores(SCHEMA);
    try {
      const songs = await legacy.table<Song>('songs').toArray();
      const settings = await legacy.table<Settings>('settings').toArray();
      await db.transaction('rw', db.songs, db.settings, async () => {
        if (songs.length) await db.songs.bulkPut(songs);
        if (settings.length && (await db.settings.count()) === 0) await db.settings.bulkPut(settings);
      });
      legacy.close();
      await Dexie.delete(LEGACY_DB_NAME);
    } finally {
      legacy.close();
    }
  })();
  return migrating;
}
