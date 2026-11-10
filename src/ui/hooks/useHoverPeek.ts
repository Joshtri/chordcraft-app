import { useCallback, useEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react';

const isMouse = (e: PointerEvent) => e.pointerType === 'mouse';

/**
 * Notion-style peek: hovering a trigger floats a panel open, and moving the
 * pointer away closes it again. Mouse only; touch and keyboard users click the
 * trigger instead. Short delays forgive passing over the trigger or crossing
 * the gap between trigger and panel.
 */
export function useHoverPeek(enabled: boolean, { openDelay = 120, closeDelay = 300 } = {}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const panelRef = useRef<HTMLDivElement>(null);

  const cancel = useCallback(() => window.clearTimeout(timer.current), []);
  const schedule = useCallback(
    (next: boolean, ms: number) => {
      cancel();
      timer.current = window.setTimeout(() => setOpen(next), ms);
    },
    [cancel],
  );
  const close = useCallback(() => {
    cancel();
    setOpen(false);
  }, [cancel]);

  useEffect(() => {
    if (!enabled) close();
  }, [enabled, close]);
  useEffect(() => cancel, [cancel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  // someone typing in the panel's search keeps it open even if the pointer drifts off
  const typingInside = () => {
    const a = document.activeElement;
    return a instanceof HTMLInputElement && !!panelRef.current?.contains(a);
  };

  const triggerProps = {
    onPointerEnter: (e: PointerEvent) => enabled && isMouse(e) && schedule(true, openDelay),
    onPointerLeave: (e: PointerEvent) => enabled && isMouse(e) && !typingInside() && schedule(false, closeDelay),
  };

  const panelProps = {
    ref: panelRef,
    onPointerEnter: cancel,
    onPointerLeave: (e: PointerEvent) => isMouse(e) && !typingInside() && schedule(false, closeDelay),
    onBlur: (e: FocusEvent<HTMLDivElement>) => {
      const stillInside = e.currentTarget.contains(e.relatedTarget as Node | null);
      if (!stillInside && !e.currentTarget.matches(':hover')) schedule(false, closeDelay);
    },
  };

  return { open, close, triggerProps, panelProps };
}
