/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isChord, parseChord, transposeChord } from './chord';
import { fileBaseName, parseChordSheetFile, toChordPro, toPlainText } from './export/formats';
import { isProjectFileName, parseProjectFile, ProjectFileError, toProjectFile } from './export/projectFile';
import { transposeKey } from './notes';
import { isSectionLabel, SECTION_TYPES, sectionLabelFor, suggestSectionName } from './section';
import { findShapes, powerChordShapes } from './shapes/lookup';
import { chordPitches, pitchNames, shapePitches, soundingPitches } from './shapes/pitches';
import type { ChordDb, ChordShape } from './shapes/types';
import { chordSequence, collectChords, parseSheet, playItems, removeChordAt, replaceChordAt, toTwoLineText, transposeSource } from './sheet';
import { emptyGrid, gridIsEmpty, gridToLines, hasTechniqueMarks, isTabLine, linesToGrid, moveNote, parseTab, withFret } from './tab';
import { STRUM_PATTERNS, strokeAt, strokeIndex, strumPattern } from './strum';
import { hasBracketChords, importChordSheet, isChordLine, isChordsAboveLyrics } from './ugImport';

const db = JSON.parse(
  readFileSync(new URL('../../node_modules/@tombatossals/chords-db/lib/guitar.json', import.meta.url), 'utf8'),
) as ChordDb;

describe('chords', () => {
  it.each(['G', 'Gm', 'G7', 'Gmaj7', 'Gm7b5', 'Gsus4', 'Gadd9', 'G/B', 'Bbm7', 'C#dim7', 'C2', 'Dsus', 'E5', 'Am(add9)'.replace('(add9)', 'add9'), 'Cmaj7#11', 'Ammaj7', 'F#7#9'])(
    'reads %s',
    (name) => expect(isChord(name)).toBe(true),
  );

  it.each(['Chorus', 'Hello', 'H', 'x2', 'Gx', ''])('rejects %s', (name) => expect(isChord(name)).toBe(false));

  it('splits root, quality and bass', () => {
    expect(parseChord('Bbm7/F')).toEqual({ root: 'Bb', quality: 'm7', bass: 'F' });
  });

  it('transposes and keeps flat spelling', () => {
    expect(transposeChord('G/B', 2)).toBe('A/C#');
    expect(transposeChord('Bb', 1)).toBe('B');
    expect(transposeChord('Eb7', -1)).toBe('D7');
    expect(transposeChord('N.C.', 3)).toBe('N.C.');
  });

  it('moves the song key with the chords', () => {
    expect(transposeKey('G', 2)).toBe('A');
    expect(transposeKey('B', 1)).toBe('C');
    expect(transposeKey('C', -1)).toBe('B');
  });
});

describe('sections', () => {
  it.each(['Chorus', '[Verse 2]', 'Bridge:', 'Reff', 'Pre-Chorus', '(Intro)', 'Chorus x2'])('%s is a label', (l) =>
    expect(isSectionLabel(l)).toBe(true),
  );
  it('a lyric is not a label', () => expect(isSectionLabel('Chorus of angels sing')).toBe(false));

  it.each(['Bait 2', 'Pre-Reff', 'Post-Chorus', 'Vamp', 'Middle 8', 'Musik', 'Penutup'])('%s (alias) is a label', (l) =>
    expect(isSectionLabel(l)).toBe(true),
  );

  it.each([
    ['Chours', 'Chorus'],
    ['Chrous', 'Chorus'],
    ['[Brigde]', 'Bridge'],
    ['Vers 2', 'Verse'],
    ['Intor:', 'Intro'],
    ['Outtro', 'Outro'],
    ['Pre-Chrous', 'Pre-Chorus'],
    ['Refrian', 'Refrain'],
    ['Overtune', 'Overture'],
  ])('suggests a fix for %s', (line, fix) => expect(suggestSectionName(line)?.replacement).toBe(fix));

  it('points at only the misspelled word', () => {
    expect(suggestSectionName('[Brigde]')).toMatchObject({ from: 1, to: 7 });
  });

  it.each(['Chorus', 'Hallelujah', 'Amen', 'Oh', 'Come let us sing', '[G]Chours', 'Love'])('leaves %s alone', (line) =>
    expect(suggestSectionName(line)).toBeNull(),
  );

  it('numbers the next verse', () => {
    const verse = SECTION_TYPES.find((t) => t.name === 'Verse')!;
    expect(sectionLabelFor(verse, '')).toBe('Verse 1');
    expect(sectionLabelFor(verse, 'Verse 1\n[G]a\n\nChorus\n[C]b\n\nVerse 2\n[D]c')).toBe('Verse 3');
    expect(sectionLabelFor(SECTION_TYPES.find((t) => t.name === 'Chorus')!, 'Chorus')).toBe('Chorus');
  });
});

describe('sheet', () => {
  const src = 'Chorus\n[G]Morning [C]light\n\n[Xyz]odd';

  it('parses lines with chord offsets that point back into the source', () => {
    const lines = parseSheet(src);
    expect(lines[0]).toEqual({ kind: 'section', label: 'Chorus' });
    const lyric = lines[1];
    if (lyric.kind !== 'lyric') throw new Error('expected lyric');
    const c = lyric.segments[1].chord!;
    expect(src.slice(c.start, c.end)).toBe('C');
    expect(lines[2]).toEqual({ kind: 'blank' });
  });

  it('marks unknown bracket text as invalid', () => {
    const odd = parseSheet(src)[3];
    expect(odd.kind === 'lyric' && odd.segments[0].chord?.valid).toBe(false);
  });

  it('transposes chords but leaves bracketed section labels alone', () => {
    expect(transposeSource('[Chorus]\n[G]Hi [Bridge]', 2)).toBe('[Chorus]\n[A]Hi [Bridge]');
  });

  it('collects unique chords in order', () => {
    expect(collectChords('[G]a [C]b [G]c [Xyz]d')).toEqual(['G', 'C']);
  });

  it('replaces and removes a chord in place', () => {
    const line = parseSheet('[G]Hi [C]there')[0];
    if (line.kind !== 'lyric') throw new Error();
    const ref = line.segments[1].chord!;
    expect(replaceChordAt('[G]Hi [C]there', ref, 'Cadd9')).toBe('[G]Hi [Cadd9]there');
    expect(removeChordAt('[G]Hi [C]there', ref)).toBe('[G]Hi there');
  });

  it('round-trips to chords-above-lyrics text', () => {
    expect(toTwoLineText('[G]Morning [C]light')).toBe('G       C\nMorning light');
  });
});

describe('Ultimate Guitar paste', () => {
  it('lines chords up over the right column', () => {
    const pasted = '[Verse 1]\nG       C\nMorning light\n\nEm  D\n';
    expect(importChordSheet(pasted)).toBe('Verse 1\n[G]Morning [C]light\n\n[Em] [D]');
  });

  it('handles chords past the end of the lyric and UG markup', () => {
    expect(importChordSheet('[ch]G[/ch]          [ch]D[/ch]\nShort')).toBe('[G]Short      [D]');
  });

  it('does not mistake bracketed section labels for bracket chords', () => {
    expect(hasBracketChords('[Chorus]\nD    A\nWords')).toBe(false);
    expect(hasBracketChords('[D]Words')).toBe(true);
  });

  it('spots chord lines with N.C. and repeat marks', () => {
    expect(isChordLine('G  N.C.  D  x2')).toBe(true);
    expect(isChordLine('A man and a dog')).toBe(false);
  });
});

describe('files', () => {
  const song = { title: 'Morning Light', artist: 'Me', key: 'G', capo: 2, source: 'Chorus\n[G]Morning [C]light' };

  it('round-trips a .chordcraft project', () => {
    const text = toProjectFile([song]);
    expect(JSON.parse(text)).toMatchObject({ format: 'chordcraft', app: 'ChordCraft' });
    expect(parseProjectFile(text)).toEqual([song]);
  });

  it('still opens project files saved before the rename (.kunci)', () => {
    const old = JSON.stringify({ format: 'kunci', version: 1, app: 'Kunci Lirik', exportedAt: '', songs: [song] });
    expect(parseProjectFile(old)).toEqual([song]);
    expect(isProjectFileName('Old Song.KUNCI')).toBe(true);
    expect(isProjectFileName('new.chordcraft')).toBe(true);
    expect(isProjectFileName('song.cho')).toBe(false);
  });

  it('rejects files that are not projects', () => {
    expect(() => parseProjectFile('{"hello":1}')).toThrow(ProjectFileError);
    expect(() => parseProjectFile('not json')).toThrow(ProjectFileError);
  });

  it('writes and reads ChordPro', () => {
    const cho = toChordPro(song);
    expect(cho).toContain('{title: Morning Light}');
    expect(cho).toContain('{comment: Chorus}');
    expect(parseChordSheetFile(cho)).toEqual(song);
  });

  it('reads a plain chord sheet and names it after the file', () => {
    const s = parseChordSheetFile('G       C\nMorning light', 'morning-light.txt');
    expect(s.title).toBe('morning light');
    expect(s.source).toBe('[G]Morning [C]light');
  });

  it('writes plain text with the meta line', () => {
    expect(toPlainText(song)).toBe('Morning Light\nMe · Key G · Capo 2\n\n[Chorus]\nG       C\nMorning light\n');
  });

  it('makes safe file names', () => {
    expect(fileBaseName('Kasih Setia-Mu (Live!)')).toBe('kasih-setia-mu-live');
    expect(fileBaseName('???')).toBe('song');
  });
});

describe('chord shapes', () => {
  it('finds common chords exactly', () => {
    const g = findShapes(db, 'G');
    expect(g.exact).toBe(true);
    expect(g.shapes[0].frets).toHaveLength(6);
  });

  it('maps sharps to the dataset spelling', () => {
    expect(findShapes(db, 'A#m7').shapes.length).toBeGreaterThan(0);
    expect(findShapes(db, 'Dbmaj7').shapes.length).toBeGreaterThan(0);
  });

  it('uses real slash chord shapes when they exist', () => {
    expect(findShapes(db, 'C/E')).toMatchObject({ exact: true, shownAs: 'C/E' });
  });

  it('explains approximations and fallbacks', () => {
    expect(findShapes(db, 'C2')).toMatchObject({ shownAs: 'Csus2', note: expect.stringContaining('Csus2') });
    const odd = findShapes(db, 'Cmaj7#11');
    expect(odd.exact).toBe(false);
    expect(odd.shownAs).toBe('C');
    expect(odd.shapes.length).toBeGreaterThan(0);
  });

  it('generates power chords', () => {
    expect(powerChordShapes('E')[0].frets).toEqual([0, 2, 2, -1, -1, -1]);
    const g5 = powerChordShapes('G')[0];
    expect(g5).toMatchObject({ frets: [1, 3, 3, -1, -1, -1], baseFret: 3 });
    expect(powerChordShapes('A')[1].frets).toEqual([-1, 0, 2, 2, -1, -1]);
  });

  it('has a shape for every root in the qualities the popover offers', () => {
    const roots = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const qualities = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', 'add9', '6', '9', 'dim', 'aug', 'm7b5', '5'];
    for (const r of roots) for (const q of qualities) expect(findShapes(db, r + q).exact, r + q).toBe(true);
  });
});

describe('chord sounds', () => {
  it('turns every shape into the same notes the dataset lists', () => {
    for (const entries of Object.values(db.chords))
      for (const entry of entries)
        for (const shape of entry.positions as (ChordShape & { midi?: number[] })[])
          if (shape.midi) expect(shapePitches(shape), `${entry.key}${entry.suffix}`).toEqual(shape.midi);
  });

  it('plays an open C chord', () => {
    const c = findShapes(db, 'C').shapes[0];
    expect(pitchNames(shapePitches(c), 'C')).toEqual(['C', 'E', 'G', 'C', 'E']);
  });

  it('adds the bass under slash chords that lack it', () => {
    const shape = findShapes(db, 'Cmaj7').shapes[0];
    const pitches = chordPitches(shape, 'Cmaj7/G');
    expect(pitches[0] % 12).toBe(7);
    expect(pitches[0]).toBeLessThan(pitches[1]);
    expect(chordPitches(shape, 'Cmaj7')).toEqual(shapePitches(shape));
  });

  it('spells notes with flats for flat chords', () => {
    expect(pitchNames([58, 61, 65], 'Bbm')).toEqual(['Bb', 'Db', 'F']);
  });
});

describe('song playback', () => {
  it('lists every valid chord in playing order, repeats included', () => {
    const source = ['Verse', '[G]one [C]two [G]three', '[Xyz]bad [D]four'].join('\n');
    const seq = chordSequence(source);
    expect(seq.map((c) => c.name)).toEqual(['G', 'C', 'G', 'D']);
    expect(source.slice(seq[3].start, seq[3].end)).toBe('D');
  });

  it('raises every note by the capo', () => {
    const open = soundingPitches(db, 'G');
    expect(open.length).toBeGreaterThan(0);
    expect(soundingPitches(db, 'G', 2)).toEqual(open.map((p) => p + 2));
  });
});

describe('strumming', () => {
  it('repeats a pattern across a long chord', () => {
    const p = strumPattern('pop');
    const two = Array.from({ length: 16 }, (_, i) => strokeAt(p, i)).join('');
    expect(two).toBe('D-DU-UDUD-DU-UDU');
  });

  it('plays "once" only at the start of the chord', () => {
    const p = strumPattern('once');
    expect([0, 1, 8].map((i) => strokeAt(p, i))).toEqual(['D', '-', '-']);
    expect(strokeIndex(p, 3)).toBe(-1);
  });

  it('falls back to the first pattern for unknown ids', () => {
    expect(strumPattern('nope')).toBe(STRUM_PATTERNS[0]);
  });
});

describe('tabs', () => {
  const riff = [
    'e|-----0-----0---|',
    'B|---1---1-----1-|',
    'G|-0-----------0-|',
    'D|---------------|',
    'A|-3-------------|',
    'E|---------------|',
  ];

  it('recognizes tab lines and nothing else', () => {
    expect(riff.every(isTabLine)).toBe(true);
    expect(isTabLine('|-0--2--3-|')).toBe(true);
    expect(isTabLine('e|--0--| x2')).toBe(true);
    expect(isTabLine('Hello | world')).toBe(false);
    expect(isTabLine('[G]Morning light')).toBe(false);
    expect(isTabLine('Verse')).toBe(false);
  });

  it('reads notes left to right, high e on top', () => {
    const { events, playable } = parseTab(riff);
    expect(playable).toBe(true);
    // first column: G string open + A string fret 3 (a C chord's root and fifth)
    expect(events[0].notes).toEqual(expect.arrayContaining([{ string: 3, fret: 0 }, { string: 1, fret: 3 }]));
    expect(events.map((e) => e.time)).toEqual([1, 3, 5, 7, 11, 13]);
    expect(events[1].notes).toEqual([{ string: 4, fret: 1 }]);
  });

  it('reads two-digit frets and skips bar lines when timing', () => {
    const tab = parseTab([
      'e|--12--|--3--|',
      'B|------|-----|',
      'G|------|-----|',
      'D|------|-----|',
      'A|------|-----|',
      'E|------|-----|',
    ]);
    expect(tab.events.map((e) => e.notes[0].fret)).toEqual([12, 3]);
    expect(tab.events[0].width).toBe(2);
    expect(tab.events[1].time - tab.events[0].time).toBe(6);
  });

  it('only plays 6-string tabs', () => {
    expect(parseTab(riff.slice(0, 4)).playable).toBe(false);
  });

  it('groups tab lines into one block on the sheet', () => {
    const source = ['Intro', ...riff, '', 'Verse', '[G]Hello'].join('\n');
    const lines = parseSheet(source);
    expect(lines.map((l) => l.kind)).toEqual(['section', 'tab', 'blank', 'section', 'lyric']);
    const items = playItems(source);
    expect(items.map((i) => i.kind)).toEqual(['tab', 'chord']);
    expect(toTwoLineText(source)).toContain(riff.join('\n'));
  });

  it('keeps pasted tabs intact and leaves chord names above them alone', () => {
    const pasted = ['[Intro]', 'C', ...riff, '', 'G', 'Hello there'].join('\n');
    const out = importChordSheet(pasted);
    expect(out).toContain(riff.join('\n'));
    expect(out).not.toContain('[C]e|');
    expect(out).toContain('[G]Hello there');
  });
});

describe('pasting into the editor', () => {
  it('spots chord-site layout worth converting', () => {
    expect(isChordsAboveLyrics('G        D/F#     C\n  Walking down the river road')).toBe(true);
    expect(isChordsAboveLyrics('[G]Already [C]converted\n[D]text')).toBe(false);
    expect(isChordsAboveLyrics('Am')).toBe(false);
    expect(isChordsAboveLyrics('Just some lyrics\nwith no chords')).toBe(false);
  });

  it('puts each chord over the letter it sat above', () => {
    expect(importChordSheet('G       D/F#\nWalking down the road')).toBe('[G]Walking [D/F#]down the road');
  });
});

describe('tab editor grid', () => {
  it('writes a grid as tab lines the sheet recognizes', () => {
    const grid = emptyGrid(8);
    grid[4][0] = 3; // A string, fret 3
    grid[3][1] = 2;
    grid[2][2] = 0;
    grid[0][3] = 12;
    const lines = gridToLines(grid);
    expect(lines).toHaveLength(6);
    expect(lines[0].startsWith('e|')).toBe(true);
    expect(lines[5].startsWith('E|')).toBe(true);
    expect(lines.every(isTabLine)).toBe(true);
    expect(new Set(lines.map((l) => l.length)).size).toBe(1);
    const { events } = parseTab(lines);
    expect(events.map((e) => e.notes)).toEqual([
      [{ string: 1, fret: 3 }],
      [{ string: 2, fret: 2 }],
      [{ string: 3, fret: 0 }],
      [{ string: 5, fret: 12 }],
    ]);
  });

  it('saves and re-opens a tab without losing notes or rests', () => {
    const grid = emptyGrid(16);
    grid[1][0] = 1;
    grid[2][0] = 0; // two notes together
    grid[5][3] = 3; // after a rest
    grid[0][9] = 15; // in the second bar
    expect(linesToGrid(gridToLines(grid))).toEqual(grid);
  });

  it('opens pasted tabs, and flags marks it would drop', () => {
    const pasted = ['e|-----0-----0---|', 'B|---1---1-----1-|', 'G|-0-----------0-|', 'D|---------------|', 'A|-3-------------|', 'E|---------------|'];
    const grid = linesToGrid(pasted)!;
    expect(grid[4][0]).toBe(3);
    expect(grid[2][0]).toBe(0);
    expect(gridIsEmpty(grid)).toBe(false);
    expect(hasTechniqueMarks(pasted)).toBe(false);
    expect(hasTechniqueMarks(['e|--5h7--|'])).toBe(true);
    expect(linesToGrid(pasted.slice(0, 4))).toBeNull();
  });
});

describe('moving notes in the tab editor', () => {
  const grid = withFret(withFret(emptyGrid(8), 4, 0, 3), 2, 2, 5);

  it('moves a note to another string and column', () => {
    const moved = moveNote(grid, { row: 4, col: 0 }, { row: 5, col: 1 });
    expect(moved[4][0]).toBeNull();
    expect(moved[5][1]).toBe(3);
  });

  it('replaces the note it lands on, or copies when asked', () => {
    expect(moveNote(grid, { row: 4, col: 0 }, { row: 2, col: 2 })[2][2]).toBe(3);
    const copied = moveNote(grid, { row: 4, col: 0 }, { row: 4, col: 3 }, true);
    expect([copied[4][0], copied[4][3]]).toEqual([3, 3]);
  });

  it('leaves the grid alone for empty spots, the same spot or outside the grid', () => {
    expect(moveNote(grid, { row: 0, col: 0 }, { row: 1, col: 1 })).toBe(grid);
    expect(moveNote(grid, { row: 4, col: 0 }, { row: 4, col: 0 })).toBe(grid);
    expect(moveNote(grid, { row: 4, col: 0 }, { row: 9, col: 0 })).toBe(grid);
  });
});
