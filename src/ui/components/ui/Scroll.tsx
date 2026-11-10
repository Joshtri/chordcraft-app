import { ScrollArea } from '@base-ui/react/scroll-area';
import type { ReactNode, Ref } from 'react';
import { cn } from './recipes';

interface Props {
  children: ReactNode;
  /** Which scrollbars to draw. */
  axis?: 'y' | 'x' | 'both';
  className?: string;
  viewportClassName?: string;
  viewportRef?: Ref<HTMLDivElement>;
}

const bar = cn(
  'flex touch-none p-0.5 opacity-0 select-none transition-opacity duration-150 ease-out',
  'data-hovering:opacity-100 data-scrolling:opacity-100 data-scrolling:duration-0',
  'data-[orientation=vertical]:w-2.5 data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-col',
);
const thumb = 'w-full rounded-full bg-line-strong data-[orientation=horizontal]:h-full';

/** Thin overlay scrollbars that show while scrolling or hovering, like a native desktop app. */
export function Scroll({ children, axis = 'y', className, viewportClassName, viewportRef }: Props) {
  return (
    <ScrollArea.Root className={cn('relative min-h-0 min-w-0', className)}>
      <ScrollArea.Viewport ref={viewportRef} data-scroll-viewport className={cn('size-full overscroll-contain', viewportClassName)}>
        {children}
      </ScrollArea.Viewport>
      {axis !== 'x' && (
        <ScrollArea.Scrollbar orientation="vertical" className={bar}>
          <ScrollArea.Thumb className={thumb} />
        </ScrollArea.Scrollbar>
      )}
      {axis !== 'y' && (
        <ScrollArea.Scrollbar orientation="horizontal" className={bar}>
          <ScrollArea.Thumb className={thumb} />
        </ScrollArea.Scrollbar>
      )}
      {axis === 'both' && <ScrollArea.Corner />}
    </ScrollArea.Root>
  );
}

/**
 * Scrolls the nearest Scroll so `el` is in view, without moving any other
 * container. Vertically it keeps the element in the upper part of the view,
 * so the lines that come next stay visible.
 */
export function revealInScroll(el: HTMLElement, axis: 'x' | 'y') {
  const viewport = el.closest<HTMLElement>('[data-scroll-viewport]');
  if (!viewport) return;
  const r = el.getBoundingClientRect();
  const v = viewport.getBoundingClientRect();
  const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (axis === 'y') {
    const top = r.top - v.top;
    if (top >= v.height * 0.15 && top + r.height <= v.height * 0.7) return;
    viewport.scrollTo({ top: viewport.scrollTop + top - v.height * 0.3, behavior });
  } else {
    const left = r.left - v.left;
    if (left >= 0 && left + r.width <= v.width) return;
    viewport.scrollTo({ left: viewport.scrollLeft + left - (v.width - r.width) / 2, behavior });
  }
}
