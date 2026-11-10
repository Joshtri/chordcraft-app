import { isTauri } from '@tauri-apps/api/core';
import { useEffect, useState } from 'react';
import { isMac } from '../shortcuts';
import { cn } from './ui/recipes';

/**
 * Where the window's own buttons live. Windows and Linux draw ours (the native
 * title bar is turned off); macOS keeps its traffic lights over our title bar.
 */
export const windowChrome: 'custom' | 'mac' | 'none' = !isTauri() ? 'none' : isMac ? 'mac' : 'custom';

type AppWindow = Awaited<ReturnType<typeof loadWindow>>;
const loadWindow = () => import('@tauri-apps/api/window').then((m) => m.getCurrentWindow());

/** Keeps the taskbar / dock title in step with the open song. */
export function useWindowTitle(title: string) {
  useEffect(() => {
    document.title = title;
    if (windowChrome !== 'none') void loadWindow().then((w) => w.setTitle(title)).catch(() => {});
  }, [title]);
}

const windowButton = cn(
  'grid w-[46px] place-items-center bg-transparent text-fg transition-colors duration-100 ease-out',
  'focus-visible:-outline-offset-2',
  '[&_svg]:size-2.5 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-1 [&_svg]:[shape-rendering:crispEdges]',
);

const plainButton = cn(windowButton, 'hover:bg-hover active:bg-selected');

const closeButton = cn(
  windowButton,
  'hover:bg-window-close hover:text-on-window-close active:bg-[color-mix(in_oklab,var(--color-window-close)_85%,black)]',
  'active:text-on-window-close [&_svg]:[shape-rendering:geometricPrecision]',
);

/** Minimize, maximize and close, drawn like the Windows 11 ones. */
export function WindowControls() {
  const [win, setWin] = useState<AppWindow | null>(null);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (windowChrome !== 'custom') return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void loadWindow().then(async (w) => {
      if (cancelled) return;
      setWin(w);
      const sync = async () => setMaximized(await w.isMaximized());
      await sync();
      unlisten = await w.onResized(() => void sync());
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  if (windowChrome !== 'custom') return null;

  return (
    <div className="ms-2 flex self-stretch">
      <button type="button" className={plainButton} aria-label="Minimize" onClick={() => void win?.minimize()}>
        <svg viewBox="0 0 10 10" aria-hidden>
          <path d="M0 5.5h10" />
        </svg>
      </button>
      <button
        type="button"
        className={plainButton}
        aria-label={maximized ? 'Restore down' : 'Maximize'}
        onClick={() => void win?.toggleMaximize()}
      >
        {maximized ? (
          <svg viewBox="0 0 10 10" aria-hidden>
            <path d="M2.5 2.5V0.5h7v7h-2" />
            <rect x="0.5" y="2.5" width="7" height="7" />
          </svg>
        ) : (
          <svg viewBox="0 0 10 10" aria-hidden>
            <rect x="0.5" y="0.5" width="9" height="9" />
          </svg>
        )}
      </button>
      <button type="button" className={closeButton} aria-label="Close window" onClick={() => void win?.close()}>
        <svg viewBox="0 0 10 10" aria-hidden>
          <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />
        </svg>
      </button>
    </div>
  );
}
