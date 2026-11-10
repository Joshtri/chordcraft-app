import { parseChord } from '../chord';
import { isFlatName, noteIndex, spellNote } from '../notes';
import { findShapes } from './lookup';
import type { ChordDb, ChordShape } from './types';

/** MIDI notes of the open strings in standard tuning, low E first. */
export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64] as const;

/** MIDI notes a shape sounds, low string first. Muted strings are skipped. */
export function shapePitches(shape: ChordShape): number[] {
  return shape.frets.flatMap((fret, i) =>
    fret < 0 ? [] : [STANDARD_TUNING[i] + (fret === 0 ? 0 : fret + shape.baseFret - 1)],
  );
}

/**
 * Notes to play for a chord shape. For a slash chord whose shape does not
 * already start on the bass note, the bass is added below it, as the diagram
 * note tells the player to do.
 */
export function chordPitches(shape: ChordShape, chordName: string): number[] {
  const pitches = shapePitches(shape);
  const bass = parseChord(chordName)?.bass;
  const pc = bass ? noteIndex(bass) : -1;
  if (pc < 0 || pitches.length === 0 || pitches[0] % 12 === pc) return pitches;
  let low = pitches[0] - 1;
  while (low % 12 !== pc) low--;
  return [low, ...pitches];
}

/**
 * What a chord sounds like in its first shape. With a capo, the shapes are
 * played higher up the neck, so every note rises by `capo` semitones.
 */
export function soundingPitches(db: ChordDb, chordName: string, capo = 0): number[] {
  const { shapes, shownAs } = findShapes(db, chordName);
  return shapes[0] ? chordPitches(shapes[0], shownAs).map((p) => p + capo) : [];
}

/** Note names for MIDI notes, spelled with flats when the chord uses flats. */
export function pitchNames(pitches: number[], chordName: string): string[] {
  const root = parseChord(chordName)?.root;
  const flats = root ? isFlatName(root) : false;
  return pitches.map((p) => spellNote(p, flats));
}
