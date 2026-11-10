import { fileBaseName, parseChordSheetFile, toChordPro, toPlainText } from '../core/export/formats';
import {
  isProjectFileName,
  LEGACY_PROJECT_EXTENSION,
  parseProjectFile,
  PROJECT_EXTENSION,
  toProjectFile,
} from '../core/export/projectFile';
import type { SongData } from '../core/song';
import { getPlatform, type FileFilter } from '../platform';

const PROJECT_FILTER: FileFilter = { name: 'ChordCraft project', extensions: [PROJECT_EXTENSION] };
const CHORDPRO_FILTER: FileFilter = { name: 'ChordPro', extensions: ['cho', 'chopro', 'chordpro', 'crd'] };
const TEXT_FILTER: FileFilter = { name: 'Plain text', extensions: ['txt'] };

export type SongFormat = 'project' | 'chordpro' | 'text';

const FORMATS: Record<SongFormat, { ext: string; mime: string; filter: FileFilter; write: (s: SongData) => string }> = {
  project: { ext: PROJECT_EXTENSION, mime: 'application/json', filter: PROJECT_FILTER, write: (s) => toProjectFile([s]) },
  chordpro: { ext: 'cho', mime: 'text/plain', filter: CHORDPRO_FILTER, write: toChordPro },
  text: { ext: 'txt', mime: 'text/plain', filter: TEXT_FILTER, write: toPlainText },
};

/** Returns false if the person cancelled the save dialog. */
export async function saveSongAs(song: SongData, format: SongFormat): Promise<boolean> {
  const f = FORMATS[format];
  const platform = await getPlatform();
  return platform.saveTextFile({
    suggestedName: `${fileBaseName(song.title)}.${f.ext}`,
    contents: f.write(song),
    mimeType: f.mime,
    filters: [f.filter],
  });
}

export async function saveLibrary(songs: SongData[]): Promise<boolean> {
  const platform = await getPlatform();
  const date = new Date().toISOString().slice(0, 10);
  return platform.saveTextFile({
    suggestedName: `chordcraft-backup-${date}.${PROJECT_EXTENSION}`,
    contents: toProjectFile(songs),
    mimeType: 'application/json',
    filters: [PROJECT_FILTER],
  });
}

/** Opens a project (.chordcraft or old .kunci), ChordPro or text file. Null if cancelled. Throws on unreadable files. */
export async function openSongFile(): Promise<{ name: string; songs: SongData[] } | null> {
  const platform = await getPlatform();
  const file = await platform.openTextFile([
    {
      name: 'Songs',
      extensions: [PROJECT_EXTENSION, LEGACY_PROJECT_EXTENSION, ...CHORDPRO_FILTER.extensions, 'txt'],
    },
    { ...PROJECT_FILTER, extensions: [PROJECT_EXTENSION, LEGACY_PROJECT_EXTENSION] },
    CHORDPRO_FILTER,
    TEXT_FILTER,
  ]);
  if (!file) return null;
  const isProject = isProjectFileName(file.name) || file.contents.trimStart().startsWith('{"format"');
  const songs = isProject ? parseProjectFile(file.contents) : [parseChordSheetFile(file.contents, file.name)];
  return { name: file.name, songs };
}

export async function printSheet(): Promise<void> {
  const platform = await getPlatform();
  await platform.print();
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export { toChordPro, toPlainText };
