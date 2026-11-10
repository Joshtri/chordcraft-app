import { useEffect, useMemo, useRef } from 'react';
import { collectChords } from '../../core/sheet';
import { ChordShapeViewer } from './ChordShapeViewer';
import { cn } from './ui/recipes';
import { revealInScroll, Scroll } from './ui/Scroll';

interface Props {
  source: string;
  leftHanded: boolean;
  /** Paper layout: cards wrap instead of scrolling sideways. */
  forPrint?: boolean;
  capo?: number;
  /** Chord being played, highlighted and scrolled into view. */
  activeName?: string | null;
}

/** Every chord used in the song, with its diagram, for quick practice. */
export function SongChords({ source, leftHanded, forPrint = false, capo = 0, activeName = null }: Props) {
  const chords = useMemo(() => collectChords(source), [source]);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const card = activeName ? listRef.current?.querySelector<HTMLElement>('[data-active]') : null;
    if (card) revealInScroll(card, 'x');
  }, [activeName]);
  if (chords.length === 0) return null;

  const list = (
    <ul ref={listRef} className={cn('flex gap-2', forPrint ? 'mb-[10pt] flex-wrap' : 'w-max px-5 py-3')}>
      {chords.map((name) => (
        <li
          key={name}
          data-active={name === activeName || undefined}
          className={cn(
            'flex shrink-0 break-inside-avoid flex-col items-center gap-0.5 rounded-md border px-1.5 pt-2 pb-1.5 shadow-border',
            'transition-[background-color,border-color] duration-150 ease-out',
            name === activeName ? 'border-accent bg-accent-soft' : 'border-transparent bg-surface',
          )}
        >
          <ChordShapeViewer name={name} leftHanded={leftHanded} size="small" showNote={false} showName capo={capo} />
        </li>
      ))}
    </ul>
  );

  if (forPrint) return list;

  return (
    <section aria-label="Chords in this song" className="border-b border-line bg-sunken">
      {/* the next card peeks past the edge, so the strip reads as scrollable */}
      <Scroll axis="x">{list}</Scroll>
    </section>
  );
}
