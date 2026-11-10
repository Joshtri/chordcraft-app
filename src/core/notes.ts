export const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** Song keys as shown in the key picker. */
export const KEYS = ['C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B'] as const;

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Pitch class 0–11 for a note name like "C#" or "Bb", or -1 if unknown. */
export function noteIndex(note: string): number {
  const sharp = (SHARPS as readonly string[]).indexOf(note);
  return sharp >= 0 ? sharp : (FLATS as readonly string[]).indexOf(note);
}

export function isFlatName(note: string): boolean {
  return note.length > 1 && note[1] === 'b';
}

export function spellNote(index: number, preferFlats: boolean): string {
  return (preferFlats ? FLATS : SHARPS)[mod12(index)];
}

/** Moves a note by `semis` semitones, keeping flat spelling if the input was flat. */
export function transposeNote(note: string, semis: number): string {
  const i = noteIndex(note);
  if (i < 0) return note;
  return spellNote(i + semis, isFlatName(note));
}

/** Moves a song key ("G", "A#/Bb") by `semis` semitones. Unknown keys are returned unchanged. */
export function transposeKey(key: string, semis: number): string {
  const i = (KEYS as readonly string[]).indexOf(key);
  if (i < 0) return key;
  return KEYS[mod12(i + semis)];
}
