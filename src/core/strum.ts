/**
 * Strumming patterns, written in eighth notes over one 4-beat bar:
 * D = down-strum, U = up-strum, - = let it ring.
 * "1 & 2 & 3 & 4 &" lines up with the eight slots.
 */

export type Stroke = 'D' | 'U' | '-';

export interface StrumPattern {
  id: string;
  name: string;
  strokes: Stroke[];
  /** Play the strokes once per chord instead of repeating them. */
  once?: boolean;
}

const strokes = (s: string) => s.split('') as Stroke[];

export const STRUM_PATTERNS: StrumPattern[] = [
  { id: 'down-up', name: 'Down up', strokes: strokes('DUDUDUDU') },
  { id: 'pop', name: 'Pop', strokes: strokes('D-DU-UDU') },
  { id: 'ballad', name: 'Ballad', strokes: strokes('D-D-DUDU') },
  { id: 'rock', name: 'Driving', strokes: strokes('D-DUD-DU') },
  { id: 'down', name: 'Down on the beat', strokes: strokes('D-D-D-D-') },
  { id: 'once', name: 'Once per chord', strokes: strokes('D'), once: true },
];

export const DEFAULT_STRUM = 'down-up';

export function strumPattern(id: string): StrumPattern {
  return STRUM_PATTERNS.find((p) => p.id === id) ?? STRUM_PATTERNS[0];
}

/** The stroke at eighth-note `slot`, counted from the start of the chord. */
export function strokeAt(pattern: StrumPattern, slot: number): Stroke {
  if (pattern.once) return pattern.strokes[slot] ?? '-';
  return pattern.strokes[slot % pattern.strokes.length];
}

/** Which of the pattern's strokes `slot` lands on, for highlighting; -1 for none. */
export function strokeIndex(pattern: StrumPattern, slot: number): number {
  if (pattern.once) return slot < pattern.strokes.length ? slot : -1;
  return slot % pattern.strokes.length;
}
