import { ChevronLeft, ChevronRight, Music, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { findShapes } from '../../core/shapes/lookup';
import { chordPitches, pitchNames } from '../../core/shapes/pitches';
import { playChord } from '../audio/guitar';
import { useChordDb } from '../hooks/useChordDb';
import { ChordDiagram } from './ChordDiagram';
import { Button, IconButton } from './ui/Button';
import { cn } from './ui/recipes';
import { Tip } from './ui/Tip';

interface Props {
  name: string;
  leftHanded: boolean;
  size?: 'small' | 'large';
  /** Show the explanation under the diagram (fallbacks, slash chords). */
  showNote?: boolean;
  /** Show the chord name above the diagram, as a button that plays it. */
  showName?: boolean;
  /** Capo fret: the shape sounds this many semitones higher. */
  capo?: number;
}

const DIAGRAM_W = { small: 'w-[78px]', large: 'w-[150px]' };
const PLACEHOLDER = { small: 'h-[84px] w-[78px]', large: 'h-40 w-[150px]' };

/** A chord's diagram with arrows to flip through other ways to play it, and buttons to hear it. */
export function ChordShapeViewer({ name, leftHanded, size = 'large', showNote = true, showName = false, capo = 0 }: Props) {
  const { db, failed } = useChordDb();
  const lookup = useMemo(() => (db ? findShapes(db, name) : null), [db, name]);
  const [index, setIndex] = useState(0);

  const count = lookup?.shapes.length ?? 0;
  const i = Math.min(index, Math.max(0, count - 1));
  const shape = lookup?.shapes[i];
  const pitches = shape && lookup ? chordPitches(shape, lookup.shownAs).map((p) => p + capo) : [];

  const heading = showName && (
    <ChordNameButton name={name} disabled={pitches.length === 0} onPlay={() => playChord(pitches)} />
  );

  if (failed) {
    return (
      <>
        {heading}
        <p className="text-center text-xs text-fg-muted">Chord diagrams could not be loaded.</p>
      </>
    );
  }
  if (!lookup) {
    return (
      <>
        {heading}
        <div className={cn('rounded-sm bg-hover', PLACEHOLDER[size])} aria-busy="true" />
      </>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      {heading}
      {shape ? (
        <ChordDiagram shape={shape} name={lookup.shownAs} leftHanded={leftHanded} className={DIAGRAM_W[size]} />
      ) : (
        <div className="grid h-30 w-[150px] place-items-center text-sm text-fg-subtle">No diagram</div>
      )}
      {count > 1 && (
        <div className="flex items-center gap-1 print:hidden">
          <IconButton label="Previous way to play it" size="sm" tooltipSide="top" onClick={() => setIndex((i - 1 + count) % count)}>
            <ChevronLeft size={14} aria-hidden />
          </IconButton>
          <span className="min-w-[3ch] text-center text-xs text-fg-muted tabular-nums">
            {i + 1}/{count}
          </span>
          <IconButton label="Next way to play it" size="sm" tooltipSide="top" onClick={() => setIndex((i + 1) % count)}>
            <ChevronRight size={14} aria-hidden />
          </IconButton>
        </div>
      )}
      {size === 'large' && pitches.length > 0 && (
        <div className="mt-1 flex flex-col items-center gap-1.5 print:hidden">
          <div className="flex gap-1.5">
            <Button size="sm" icon="start" onClick={() => playChord(pitches)}>
              <Play size={13} aria-hidden /> Play
            </Button>
            <Button size="sm" icon="start" onClick={() => playChord(pitches, { style: 'arpeggio' })}>
              <Music size={13} aria-hidden /> Note by note
            </Button>
          </div>
          <p className="text-xs text-fg-muted">
            {capo ? `Notes with capo ${capo}, low to high: ` : 'Notes, low to high: '}
            <span className="font-mono text-fg">{pitchNames(pitches, lookup.shownAs).join(' ')}</span>
          </p>
        </div>
      )}
      {showNote && lookup.note && (
        <p className={cn('mt-0.5 max-w-[30ch] text-center text-xs text-balance', lookup.exact ? 'text-fg-muted' : 'text-accent-fg')}>
          {lookup.note}
        </p>
      )}
    </div>
  );
}

/** The chord name with a small play mark; clicking it strums the shape shown below. */
function ChordNameButton({ name, disabled, onPlay }: { name: string; disabled: boolean; onPlay: () => void }) {
  return (
    <Tip label={`Play ${name}`} side="top">
      <button
        type="button"
        aria-label={`Play ${name}`}
        disabled={disabled}
        onClick={onPlay}
        className={cn(
          'inline-flex items-center gap-1 rounded-sm px-1 font-mono text-md font-semibold text-accent-fg select-none',
          'transition-[background-color,scale] duration-150 ease-out enabled:hover:bg-hover motion-safe:enabled:active:scale-96',
          'outline-none focus-visible:ring-3 focus-visible:ring-focus/28',
        )}
      >
        {name}
        <Play size={10} aria-hidden className="fill-current opacity-70 print:hidden" />
      </button>
    </Tip>
  );
}
