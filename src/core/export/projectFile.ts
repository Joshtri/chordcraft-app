import { clampCapo, UNTITLED, type SongData } from '../song';

/**
 * The .chordcraft project file: plain JSON holding one or more songs, used to
 * move songs between devices and to back them up without an account.
 * Files from before the rename (.kunci, format "kunci") still open.
 */

export const PROJECT_EXTENSION = 'chordcraft';
export const LEGACY_PROJECT_EXTENSION = 'kunci';
export const PROJECT_VERSION = 1;

const FORMATS = ['chordcraft', 'kunci'] as const;

export interface ProjectFile {
  format: (typeof FORMATS)[number];
  version: number;
  app: string;
  exportedAt: string;
  songs: SongData[];
}

export class ProjectFileError extends Error {}

export function toProjectFile(songs: SongData[], now = new Date()): string {
  const file: ProjectFile = {
    format: 'chordcraft',
    version: PROJECT_VERSION,
    app: 'ChordCraft',
    exportedAt: now.toISOString(),
    songs: songs.map(({ title, artist, key, capo, source }) => ({ title, artist, key, capo, source })),
  };
  return JSON.stringify(file, null, 2) + '\n';
}

export function isProjectFileName(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith(`.${PROJECT_EXTENSION}`) || lower.endsWith(`.${LEGACY_PROJECT_EXTENSION}`);
}

export function parseProjectFile(text: string): SongData[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ProjectFileError('This file is not a ChordCraft project (it is not valid JSON).');
  }
  const format = (data as ProjectFile | null)?.format;
  if (!data || typeof data !== 'object' || !(FORMATS as readonly unknown[]).includes(format)) {
    throw new ProjectFileError('This file is not a ChordCraft project.');
  }
  const file = data as ProjectFile;
  if (typeof file.version !== 'number' || file.version > PROJECT_VERSION) {
    throw new ProjectFileError('This project was made by a newer version of ChordCraft. Update the app to open it.');
  }
  if (!Array.isArray(file.songs)) {
    throw new ProjectFileError('This project file has no songs in it.');
  }
  return file.songs.map((s) => ({
    title: typeof s?.title === 'string' && s.title.trim() ? s.title : UNTITLED,
    artist: typeof s?.artist === 'string' ? s.artist : '',
    key: typeof s?.key === 'string' ? s.key : 'G',
    capo: clampCapo(s?.capo),
    source: typeof s?.source === 'string' ? s.source : '',
  }));
}
