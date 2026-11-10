import { ArrowDown, ArrowUp } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { strokeIndex, type StrumPattern } from '../../core/strum';
import type { SlotStore } from '../hooks/useSongPlayer';
import { cn } from './ui/recipes';

/** A pattern as arrows: ↓ down, ↑ up, · let it ring. */
export function StrumArrows({ pattern, current = -1, className }: { pattern: StrumPattern; current?: number; className?: string }) {
  const label = pattern.strokes.map((s) => (s === 'D' ? 'down' : s === 'U' ? 'up' : 'rest')).join(', ');
  return (
    <span role="img" aria-label={label} className={cn('inline-flex items-center', className)}>
      {pattern.strokes.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            'grid h-5 w-3.5 place-items-center rounded-xs transition-colors duration-75',
            // on-beat slots (1 2 3 4) stand out a little from the "&"s
            i === current ? 'bg-accent text-on-accent' : i % 2 === 0 ? 'text-fg' : 'text-fg-muted',
          )}
        >
          {s === 'D' ? <ArrowDown size={12} strokeWidth={2.5} /> : s === 'U' ? <ArrowUp size={12} strokeWidth={2.5} /> : '·'}
        </span>
      ))}
    </span>
  );
}

/** The pattern with the strum being played lit up. Re-renders on every eighth note, on its own. */
export function LiveStrum({ pattern, slot }: { pattern: StrumPattern; slot: SlotStore }) {
  const step = useSyncExternalStore(slot.subscribe, slot.get);
  return <StrumArrows pattern={pattern} current={step < 0 ? -1 : strokeIndex(pattern, step)} />;
}
