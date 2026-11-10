import { Pencil, Play } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { TabBlock } from '../../core/tab';
import type { Store, TabCursor } from '../hooks/useSongPlayer';
import { Button } from './ui/Button';
import { cn } from './ui/recipes';
import { revealInScroll, Scroll } from './ui/Scroll';

interface Props {
  tab: TabBlock;
  /** Chords open popovers and tabs can be played. Off for printing. */
  interactive: boolean;
  /** This block is the one playing. */
  active: boolean;
  cursor?: Store<TabCursor>;
  onPlay?: () => void;
  onEdit?: () => void;
}

/** A tab, kept as one block that scrolls sideways instead of wrapping. */
export function TabBlockView({ tab, interactive, active, cursor, onPlay, onEdit }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (active && ref.current) revealInScroll(ref.current, 'y');
  }, [active]);

  const lines = (
    <div className="relative w-max py-1 pe-4 leading-[1.3] whitespace-pre">
      {active && cursor && <Marker cursor={cursor} />}
      <div className="relative">{tab.lines.join('\n')}</div>
    </div>
  );

  return (
    <figure
      ref={ref}
      className={cn(
        'my-[0.6em] rounded-md border print:break-inside-avoid',
        'transition-[background-color,border-color] duration-150 ease-out',
        active ? 'border-accent bg-accent-soft' : 'border-line bg-sunken',
      )}
    >
      <figcaption className="flex min-h-8 items-center gap-2 ps-3 pe-1 pt-1 font-sans">
        <span className="text-xs font-semibold tracking-wider text-fg-muted uppercase">Tab</span>
        {interactive &&
          (tab.playable ? (
            <div className="ms-auto flex gap-0.5 print:hidden">
              <Button variant="ghost" size="sm" icon="start" onClick={onEdit}>
                <Pencil size={12} aria-hidden /> Edit
              </Button>
              {tab.events.length > 0 && (
                <Button variant="ghost" size="sm" icon="start" onClick={onPlay}>
                  <Play size={12} aria-hidden className="fill-current" /> Play tab
                </Button>
              )}
            </div>
          ) : (
            <span className="ms-auto pe-2 text-xs text-fg-muted">Only 6-string guitar tabs can be played</span>
          ))}
      </figcaption>
      {interactive ? (
        <Scroll axis="x" viewportClassName="px-3 pb-1.5">
          {lines}
        </Scroll>
      ) : (
        <div className="px-3 pb-1.5">{lines}</div>
      )}
    </figure>
  );
}

/** Highlights the note being played; character columns line up because the font is monospaced. */
function Marker({ cursor }: { cursor: Store<TabCursor> }) {
  const at = useSyncExternalStore(cursor.subscribe, cursor.get);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (at && ref.current) revealInScroll(ref.current, 'x');
  }, [at]);
  if (!at) return null;
  return (
    <span
      ref={ref}
      aria-hidden
      className="absolute inset-y-0.5 rounded-xs bg-accent"
      style={{ left: `${at.column}ch`, width: `${at.width}ch` }}
    />
  );
}
