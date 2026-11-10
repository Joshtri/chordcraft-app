import { Popover } from '@base-ui/react/popover';
import { memo, useEffect, useMemo, useRef } from 'react';
import { parseSheet, type Segment } from '../../core/sheet';
import type { Store, TabCursor } from '../hooks/useSongPlayer';
import { chordPopover } from './ChordPopover';
import { TabBlockView } from './TabBlockView';
import { cn } from './ui/recipes';
import { revealInScroll } from './ui/Scroll';

interface Props {
  source: string;
  fontSize: number;
  /** Chords open the diagram/fix popover. Off for printing. */
  interactive?: boolean;
  /** Position of the chord being played, counting valid chords from the top. */
  activeChord?: number | null;
  /** Tab block being played, counting tabs from the top. */
  activeTab?: number | null;
  tabCursor?: Store<TabCursor>;
  /** Plays one tab block (counting tabs from the top). */
  onPlayTab?: (tab: number) => void;
  /** Opens a tab block (counting tabs from the top) in the tab editor. */
  onEditTab?: (tab: number) => void;
}

/** The rendered chord sheet: chords stacked over the syllable they belong to. */
export const SongSheet = memo(function SongSheet({
  source,
  fontSize,
  interactive = true,
  activeChord = null,
  activeTab = null,
  tabCursor,
  onPlayTab,
  onEditTab,
}: Props) {
  const lines = useMemo(() => parseSheet(source), [source]);

  if (!source.trim()) {
    return (
      <div className="max-w-[46ch] space-y-2 px-6 py-8 text-pretty text-fg-muted">
        <p className="font-semibold text-fg">Nothing to show yet.</p>
        <p>
          Type in the editor with chords in brackets, like <code>[G]Morning [C]light</code>, or use{' '}
          <strong>Paste chords</strong> to bring in a song from Ultimate Guitar.
        </p>
      </div>
    );
  }

  let ordinal = -1; // counts valid chords, matching chordSequence()
  let tabOrdinal = -1;
  return (
    <div className="px-4 pt-[18px] pb-10 font-mono leading-tight md:ps-5 md:pe-6 print:p-0" style={{ fontSize }}>
      {lines.map((line, i) => {
        if (line.kind === 'blank') return <div key={i} className="h-[0.9em]" />;
        if (line.kind === 'tab') {
          const n = ++tabOrdinal;
          return (
            <TabBlockView
              key={i}
              tab={line.tab}
              interactive={interactive}
              active={n === activeTab}
              cursor={tabCursor}
              onPlay={() => onPlayTab?.(n)}
              onEdit={() => onEditTab?.(n)}
            />
          );
        }
        if (line.kind === 'section') {
          return (
            <div
              key={i}
              className={cn(
                'mt-[1em] mb-[0.5em] font-sans text-[max(0.75em,12px)] font-bold tracking-wider text-section uppercase first:mt-0',
                'print:break-after-avoid print:break-inside-avoid',
              )}
            >
              {line.label}
            </div>
          );
        }
        return (
          <div key={i} className="mb-[0.55em] flex flex-wrap items-end print:break-inside-avoid">
            {line.segments.map((seg, k) => {
              if (seg.chord?.valid) ordinal++;
              const active = !!seg.chord?.valid && ordinal === activeChord;
              return <SegmentView key={k} seg={seg} interactive={interactive} active={active} />;
            })}
          </div>
        );
      })}
    </div>
  );
});

const chordClass = (valid: boolean, active = false) =>
  cn(
    'rounded-xs pe-[0.25em] pb-[0.1em] text-[0.9em] leading-[1.3] font-semibold whitespace-pre',
    active
      ? 'bg-accent text-on-accent'
      : valid
        ? 'bg-transparent text-accent-fg'
        : 'bg-transparent text-danger underline decoration-wavy decoration-1 underline-offset-3',
  );

function SegmentView({ seg, interactive, active }: { seg: Segment; interactive: boolean; active: boolean }) {
  const { chord } = seg;
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (active && ref.current) revealInScroll(ref.current, 'y');
  }, [active]);
  return (
    <span ref={ref} className="inline-flex flex-col items-start">
      {chord ? (
        interactive ? (
          <Popover.Trigger
            handle={chordPopover}
            payload={{ name: chord.name, start: chord.start, end: chord.end }}
            className={cn(
              chordClass(chord.valid, active),
              'cursor-pointer transition-colors duration-100 ease-out',
              !active && 'hover:bg-accent-soft data-popup-open:bg-accent-soft',
            )}
            aria-current={active || undefined}
            aria-label={chord.valid ? undefined : `${chord.name}, not a recognized chord`}
          >
            {chord.name}
          </Popover.Trigger>
        ) : (
          <span className={chordClass(chord.valid, active)}>{chord.name}</span>
        )
      ) : (
        <span className={cn(chordClass(true), 'invisible')} aria-hidden>
          {' '}
        </span>
      )}
      <span className="whitespace-pre">{seg.text || ' '}</span>
    </span>
  );
}
