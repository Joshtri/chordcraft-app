import { useCallback, useEffect, useRef, useState } from 'react';

/** The parts of Cloudflare's Turnstile script this app uses. */
interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme: 'light' | 'dark' | 'auto';
      size: 'flexible';
      appearance: 'interaction-only';
      callback(token: string): void;
      'expired-callback'(): void;
      'error-callback'(): void;
      'before-interactive-callback'(): void;
      'after-interactive-callback'(): void;
    },
  ): string;
  reset(id: string): void;
  remove(id: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let script: Promise<TurnstileApi> | null = null;

function loadScript() {
  script ??= new Promise<TurnstileApi>((resolve, reject) => {
    const el = document.createElement('script');
    el.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    el.async = true;
    el.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
    el.onerror = () => {
      script = null; // allow another try
      reject(new Error('turnstile failed to load'));
    };
    document.head.append(el);
  });
  return script;
}

// long enough for someone to notice the box and click it
const WAIT_MS = 60_000;

/**
 * Cloudflare Turnstile bot check for one form. Usually invisible: it only shows a box when it needs a click.
 * Pass a null site key to turn it off. `getToken()` waits for a fresh token, or gives null when the check failed.
 * Tokens work once, so call `reset()` after each submit.
 */
export function useTurnstile(siteKey: string | null, action: string) {
  const ref = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const token = useRef<string | null>(null);
  const waiting = useRef<((token: string | null) => void)[]>([]);
  /** True while the box is showing and waits for a click. */
  const [needsClick, setNeedsClick] = useState(false);

  const settle = (value: string | null) => {
    const resolvers = waiting.current;
    waiting.current = [];
    for (const resolve of resolvers) resolve(value);
  };

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    loadScript().then(
      (turnstile) => {
        if (cancelled || !ref.current) return;
        const theme = document.documentElement.getAttribute('data-theme');
        widget.current = turnstile.render(ref.current, {
          sitekey: siteKey,
          action,
          theme: theme === 'light' || theme === 'dark' ? theme : 'auto',
          size: 'flexible',
          appearance: 'interaction-only',
          callback: (t) => {
            token.current = t;
            settle(t);
          },
          'expired-callback': () => {
            token.current = null;
          },
          'error-callback': () => {
            token.current = null;
            setNeedsClick(false);
            settle(null);
          },
          'before-interactive-callback': () => setNeedsClick(true),
          'after-interactive-callback': () => setNeedsClick(false),
        });
      },
      () => settle(null),
    );
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
      token.current = null;
      settle(null);
    };
  }, [siteKey, action]);

  const getToken = useCallback((): Promise<string | null> => {
    if (!siteKey) return Promise.resolve(null);
    if (token.current) return Promise.resolve(token.current);
    return new Promise((resolve) => {
      waiting.current.push(resolve);
      setTimeout(() => resolve(null), WAIT_MS);
    });
  }, [siteKey]);

  const reset = useCallback(() => {
    token.current = null;
    if (widget.current) window.turnstile?.reset(widget.current);
  }, []);

  return { ref, getToken, reset, needsClick, on: !!siteKey };
}
