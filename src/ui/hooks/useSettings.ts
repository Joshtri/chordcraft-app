import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useSyncExternalStore } from 'react';
import { db, DEFAULT_SETTINGS, type Settings, type ThemeSetting } from '../../storage/db';

export function useSettings(): Settings {
  const row = useLiveQuery(() => db.settings.get('app'), []);
  return { ...DEFAULT_SETTINGS, ...row };
}

/**
 * Runs a theme change with every transition switched off, so colours swap in
 * one frame instead of each control fading on its own.
 */
function withoutTransitions(change: () => void) {
  const style = document.createElement('style');
  style.append(document.createTextNode('*,*::before,*::after{transition:none !important}'));
  document.head.append(style);
  change();
  void document.body.offsetHeight; // commit the new colours while transitions are off
  requestAnimationFrame(() => requestAnimationFrame(() => style.remove()));
}

/** Puts data-theme on <html>; "system" removes it so the OS setting applies. */
export function useThemeAttribute(theme: ThemeSetting) {
  useEffect(() => {
    const root = document.documentElement;
    withoutTransitions(() => {
      if (theme === 'system') delete root.dataset.theme;
      else root.dataset.theme = theme;
    });
  }, [theme]);

  // the OS switching light/dark while the app follows it
  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => withoutTransitions(() => {});
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', notify);
      return () => mql.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
  );
}
