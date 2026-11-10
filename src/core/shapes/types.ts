/**
 * One way to finger a chord on a 6-string guitar, low E string first.
 * Matches the chords-db format: fret numbers are relative to `baseFret`.
 */
export interface ChordShape {
  /** -1 = muted, 0 = open, 1.. = fret relative to baseFret */
  frets: number[];
  /** 0 = no finger, 1 = index … 4 = pinky */
  fingers: number[];
  /** Relative frets that are played as a barre */
  barres: number[];
  /** Fret shown at the top of the diagram (1 = the nut) */
  baseFret: number;
  capo?: boolean;
}

export interface ChordDbEntry {
  key: string;
  suffix: string;
  positions: ChordShape[];
}

/** Shape of @tombatossals/chords-db lib/guitar.json (only the parts we use). */
export interface ChordDb {
  chords: Record<string, ChordDbEntry[]>;
}

export interface ShapeLookup {
  /** Chord the shapes are for, e.g. "Csus2" when "C2" was asked for. */
  shownAs: string;
  shapes: ChordShape[];
  /** False when we fell back to a simpler chord. */
  exact: boolean;
  /** Short explanation shown under the diagram, if any. */
  note?: string;
}
