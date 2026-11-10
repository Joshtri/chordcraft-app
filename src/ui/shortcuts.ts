import { useEffect, useRef } from 'react';

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

export interface Shortcut {
  key: string;
  shift?: boolean;
}

/** "Ctrl+Shift+S" on Windows and Linux, "⇧⌘S" on macOS. */
export function shortcutLabel({ key, shift }: Shortcut): string {
  const k = key.length === 1 ? key.toUpperCase() : key;
  return isMac ? `${shift ? '⇧' : ''}⌘${k}` : `Ctrl+${shift ? 'Shift+' : ''}${k}`;
}

/** Value for aria-keyshortcuts. */
export function ariaShortcut({ key, shift }: Shortcut): string {
  return `${isMac ? 'Meta' : 'Control'}+${shift ? 'Shift+' : ''}${key.toUpperCase()}`;
}

function matches(e: KeyboardEvent, { key, shift = false }: Shortcut) {
  const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  return mod && !e.altKey && e.shiftKey === shift && e.key.toLowerCase() === key.toLowerCase();
}

export const SHORTCUTS = {
  newSong: { key: 'n' },
  open: { key: 'o' },
  save: { key: 's' },
  saveProject: { key: 's', shift: true },
  print: { key: 'p' },
  paste: { key: 'v', shift: true },
  sidebar: { key: 'b' },
  search: { key: 'f' },
} satisfies Record<string, Shortcut>;

export type ShortcutName = keyof typeof SHORTCUTS;

/** App-wide keyboard shortcuts. Handlers can change every render. */
export function useShortcuts(handlers: Partial<Record<ShortcutName, () => void>>) {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      for (const [name, shortcut] of Object.entries(SHORTCUTS) as [ShortcutName, Shortcut][]) {
        const run = latest.current[name];
        if (run && matches(e, shortcut)) {
          e.preventDefault();
          run();
          return;
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
