import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { DEFAULT_SPLIT_RATIO } from '../../storage/db';
import { cn } from './ui/recipes';

const MIN = 0.25;
const MAX = 0.75;
const STEP = 0.02;

const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

interface Props {
  ratio: number;
  /** Live while dragging. */
  onChange: (ratio: number) => void;
  /** Once the drag or key press is done: persist it. */
  onCommit: (ratio: number) => void;
  className?: string;
}

/**
 * Drag handle between the editor and the chord sheet. Arrow keys resize it,
 * Home/End jump to the limits, and double-click or Enter resets it.
 */
export function SplitDivider({ ratio, onChange, onCommit, className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const latest = useRef(ratio);
  latest.current = ratio;

  const fromPointer = (e: PointerEvent) => {
    const box = el.current?.parentElement?.getBoundingClientRect();
    if (!box) return;
    onChange(clamp((e.clientX - box.left) / box.width));
  };

  const set = (next: number) => {
    const r = clamp(next);
    onChange(r);
    onCommit(r);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const keys: Record<string, number> = {
      ArrowLeft: ratio - STEP,
      ArrowRight: ratio + STEP,
      Home: MIN,
      End: MAX,
      Enter: DEFAULT_SPLIT_RATIO,
    };
    if (e.key in keys) {
      e.preventDefault();
      set(keys[e.key]);
    }
  };

  return (
    <div
      ref={el}
      className={cn(
        'relative w-px cursor-col-resize touch-none bg-line transition-colors duration-100 ease-out hover:bg-line-strong',
        // 9px hit area around the 1px line
        'before:absolute before:inset-y-0 before:-inset-x-1 before:z-1',
        'focus-visible:bg-focus focus-visible:shadow-[0_0_0_1px_var(--color-focus)] focus-visible:outline-none',
        'data-dragging:bg-focus data-dragging:shadow-[0_0_0_1px_var(--color-focus)]',
        className,
      )}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize song text and chord sheet"
      aria-description="Drag or use the arrow keys. Double-click or press Enter to reset."
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={MIN * 100}
      aria-valuemax={MAX * 100}
      aria-valuetext={`Song text ${Math.round(ratio * 100)}% of the width`}
      tabIndex={0}
      data-dragging={dragging || undefined}
      onKeyDown={onKeyDown}
      onDoubleClick={() => set(DEFAULT_SPLIT_RATIO)}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      }}
      onPointerMove={(e) => dragging && fromPointer(e)}
      onPointerUp={(e) => {
        if (!dragging) return;
        e.currentTarget.releasePointerCapture(e.pointerId);
        setDragging(false);
        onCommit(latest.current);
      }}
      onPointerCancel={() => setDragging(false)}
    />
  );
}
