/**
 * Guitar tablature, as pasted from chord sites:
 *
 *   e|-----0-----0---|
 *   B|---1---1-----1-|
 *   G|-0-----------0-|
 *   D|---------------|
 *   A|-3-------------|
 *   E|---------------|
 *
 * Numbers are frets, read left to right. Tabs don't say how long notes last,
 * so timing comes from the spacing: one character is one sixteenth note.
 */

export interface TabNote {
  /** 0 = low E … 5 = high e */
  string: number;
  fret: number;
}

export interface TabEvent {
  /** Character column in the line where the note starts. */
  column: number;
  /** Characters the note takes up ("12" is 2). */
  width: number;
  /** Position in sixteenth notes from the start of the block, bar lines not counted. */
  time: number;
  /** Notes struck together. */
  notes: TabNote[];
}

export interface TabBlock {
  lines: string[];
  /** Only 6-string guitar tabs can be played. */
  playable: boolean;
  events: TabEvent[];
}

const PREFIX = /^\s*([A-Ga-g][#b]?)?\s*\|/;
/** Fret numbers, dashes, bar lines and technique marks (hammer-on, slide, bend, vibrato…). */
const BODY = /^[-\d|hpbrstxX/\\~()<>.*=^v ]+$/;
const REPEAT = /\s+(\(?[x×]\s?\d+\)?|\d+\s?[x×])\s*$/;

/** True for one string line of a tab, like "e|---0---|". */
export function isTabLine(line: string): boolean {
  const prefix = PREFIX.exec(line);
  if (!prefix) return false;
  const body = line.slice(prefix[0].length).replace(REPEAT, '');
  return BODY.test(body) && (body.match(/-/g)?.length ?? 0) >= 3;
}

/** Column just past the first "|", where the music starts. */
function bodyStart(line: string): number {
  return PREFIX.exec(line)?.[0].length ?? 0;
}

/** Maps each line to a string number. Tabs are written high e on top, unless the labels say otherwise. */
function stringOrder(lines: string[]): number[] {
  const first = PREFIX.exec(lines[0])?.[1];
  const last = PREFIX.exec(lines[lines.length - 1])?.[1];
  const lowOnTop = first === 'E' && last === 'e';
  return lines.map((_, i) => (lowOnTop ? i : lines.length - 1 - i));
}

export function parseTab(lines: string[]): TabBlock {
  const playable = lines.length === 6;
  if (!playable) return { lines, playable, events: [] };

  const order = stringOrder(lines);
  const found: { column: number; width: number; note: TabNote }[] = [];
  lines.forEach((line, i) => {
    const body = line.replace(REPEAT, '');
    for (let c = bodyStart(body); c < body.length; c++) {
      if (!/\d/.test(body[c])) continue;
      // two digits are one fret (12), unless that would be past the 24th fret
      const two = /\d/.test(body[c + 1] ?? '') && Number(body.slice(c, c + 2)) <= 24;
      const width = two ? 2 : 1;
      found.push({ column: c, width, note: { string: order[i], fret: Number(body.slice(c, c + width)) } });
      c += width - 1;
    }
  });
  found.sort((a, b) => a.column - b.column);

  // columns where every line has a bar line take no time
  const isBar = (c: number) => lines.every((l) => l[c] === '|' || l[c] === undefined);
  const start = Math.min(...lines.map(bodyStart));
  const timeAt = (column: number) => {
    let t = 0;
    for (let c = start; c < column; c++) if (!isBar(c)) t++;
    return t;
  };

  const events: TabEvent[] = [];
  for (const f of found) {
    const prev = events[events.length - 1];
    // a note that starts inside a neighbour's "12" is played with it
    if (prev && f.column < prev.column + prev.width) {
      if (!prev.notes.some((n) => n.string === f.note.string)) prev.notes.push(f.note);
      prev.width = Math.max(prev.width, f.column + f.width - prev.column);
      continue;
    }
    events.push({ column: f.column, width: f.width, time: timeAt(f.column), notes: [f.note] });
  }
  return { lines, playable, events };
}

/* ---------- editing: a tab as a grid of frets ---------- */

/** String names as tabs write them, top line first. */
export const TAB_STRINGS = ['e', 'B', 'G', 'D', 'A', 'E'] as const;

/**
 * A tab being edited: one row per string (row 0 = high e), one column per
 * eighth note. null is an empty spot.
 */
export type TabGrid = (number | null)[][];

/** Columns between bar lines in a written tab: one 4-beat bar of eighth notes. */
export const TAB_BAR = 8;
export const MAX_FRET = 24;

export function emptyGrid(columns = TAB_BAR * 2): TabGrid {
  return TAB_STRINGS.map(() => Array<number | null>(columns).fill(null));
}

export function gridIsEmpty(grid: TabGrid): boolean {
  return grid.every((row) => row.every((f) => f === null));
}

/**
 * Writes a grid as tab lines: a dash before each spot, a bar line every
 * TAB_BAR columns. Each column is two characters (an eighth note).
 */
export function gridToLines(grid: TabGrid): string[] {
  const columns = grid[0]?.length ?? 0;
  const widths = Array.from({ length: columns }, (_, c) =>
    Math.max(1, ...grid.map((row) => (row[c] === null ? 1 : String(row[c]).length))),
  );
  return grid.map((row, r) => {
    let line = `${TAB_STRINGS[r]}|`;
    row.forEach((fret, c) => {
      line += '-' + (fret === null ? '-'.repeat(widths[c]) : String(fret).padEnd(widths[c], '-'));
      if ((c + 1) % TAB_BAR === 0 || c === columns - 1) line += '|';
    });
    return line;
  });
}

/**
 * Reads tab lines back into a grid, one column per eighth note, keeping rests.
 * Returns null for tabs that aren't 6-string guitar tabs.
 */
export function linesToGrid(lines: string[]): TabGrid | null {
  const { playable, events } = parseTab(lines);
  if (!playable) return null;
  // two characters per column; a wide fret like "12" pushes the next note one character later
  const columns: number[] = [];
  events.forEach((e, i) => {
    columns.push(i === 0 ? 0 : columns[i - 1] + Math.max(1, Math.floor((e.time - events[i - 1].time) / 2)));
  });
  const used = (columns[columns.length - 1] ?? -1) + 1;
  const grid = emptyGrid(Math.max(TAB_BAR, Math.ceil(used / TAB_BAR) * TAB_BAR));
  events.forEach((e, i) => {
    for (const n of e.notes) grid[TAB_STRINGS.length - 1 - n.string][columns[i]] = n.fret;
  });
  return grid;
}

/** True when saving from the grid would drop marks like hammer-ons or slides. */
export function hasTechniqueMarks(lines: string[]): boolean {
  return lines.some((l) => /[hpbrs/\\~xX]/.test(l.replace(PREFIX, '').replace(REPEAT, '')));
}

export interface TabSpot {
  row: number;
  col: number;
}

/** The grid with one spot changed. */
export function withFret(grid: TabGrid, row: number, col: number, fret: number | null): TabGrid {
  return grid.map((r, i) => (i !== row ? r : r.map((f, j) => (j === col ? fret : f))));
}

/**
 * Moves the note at `from` to `to`, replacing whatever was there. With `copy`
 * the original stays. Returns the same grid when there is nothing to move.
 */
export function moveNote(grid: TabGrid, from: TabSpot, to: TabSpot, copy = false): TabGrid {
  const fret = grid[from.row]?.[from.col];
  if (fret === null || fret === undefined || (from.row === to.row && from.col === to.col)) return grid;
  if (grid[to.row]?.[to.col] === undefined) return grid;
  return withFret(copy ? grid : withFret(grid, from.row, from.col, null), to.row, to.col, fret);
}
