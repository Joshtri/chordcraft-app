import { isTauri } from '@tauri-apps/api/core';

/**
 * Talks to the account API on the ChordCraft website.
 * The website sends its HttpOnly cookie by itself. The desktop app runs on another
 * origin, so it keeps its session token here and sends it as a header.
 */

export interface User {
  id: string;
  email: string;
  isAdmin: boolean;
  /** False until the person opens the link in the confirmation email. */
  emailVerified: boolean;
  createdAt: number;
}

/** What the login screen can offer, from the server. */
export interface AuthOptions {
  /** Turnstile site key for the bot check, or null when the check is off. */
  turnstileSiteKey: string | null;
  /** Confirmation and password reset emails can be sent. */
  email: boolean;
}

export const desktop = isTauri();
const platform = desktop ? 'desktop' : 'web';
// web: same site (/api). desktop: the live site, or VITE_API_URL while developing.
const base = desktop ? import.meta.env.VITE_API_URL || 'https://chordcraft-60z.pages.dev' : '';

const TOKEN_KEY = 'chordcraft.session';
const USER_KEY = 'chordcraft.user';
const KNOWN_KEY = 'chordcraft.hasAccount';
const OPTIONS_KEY = 'chordcraft.authOptions';

function storage(action: (s: Storage) => string | null | void) {
  try {
    return action(localStorage) ?? null;
  } catch {
    return null;
  }
}

/** The last account seen online, so the app can open without internet. */
export function cachedUser(): User | null {
  const raw = storage((s) => s.getItem(USER_KEY));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

/** True once someone logged in on this device, so the login form comes first instead of sign up. */
export const knownDevice = () => storage((s) => s.getItem(KNOWN_KEY)) === '1';

function remember(user: User | null, token?: string) {
  storage((s) => {
    if (user) {
      s.setItem(USER_KEY, JSON.stringify(user));
      s.setItem(KNOWN_KEY, '1');
      if (token) s.setItem(TOKEN_KEY, token);
    } else {
      s.removeItem(USER_KEY);
      s.removeItem(TOKEN_KEY);
    }
  });
}

/** A failed request. `message` can be shown to people as it is. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const OFFLINE = 'Can’t reach ChordCraft. Check your internet connection and try again.';

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  const token = desktop ? storage((s) => s.getItem(TOKEN_KEY)) : null;
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${base}/api${path}`, { ...init, headers, credentials: desktop ? 'omit' : 'same-origin' });
  } catch {
    throw new ApiError(0, 'offline', OFFLINE);
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
  if (!response.ok || !data) {
    throw new ApiError(response.status, data?.error ?? 'server_error', data?.message ?? OFFLINE);
  }
  return data;
}

type Session = { user: User; token?: string };

async function enter(path: 'signup' | 'login' | 'reset-password', body: Record<string, unknown>) {
  const { user, token } = await call<Session>(`/auth/${path}`, {
    method: 'POST',
    body: JSON.stringify({ platform: link.fromDesktop ? 'desktop' : platform, ...body }),
  });
  remember(user, token);
  return user;
}

/** `turnstile` is the bot check token, when the check is on. */
export const signUp = (email: string, password: string, turnstile?: string) => enter('signup', { email, password, turnstile });
export const logIn = (email: string, password: string) => enter('login', { email, password });
/** Sets a new password from the emailed link, and logs in. */
export const resetPassword = (token: string, password: string) => enter('reset-password', { token, password });

/** Emails a link to choose a new password. Succeeds whether or not the email has an account. */
export async function forgotPassword(email: string, turnstile?: string) {
  await call('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email, turnstile }) });
}

/** Confirms the email with the token from the emailed link. */
export async function verifyEmail(token: string) {
  await call('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) });
}

/** Emails a new confirmation link to the logged in person. */
export async function resendVerification() {
  await call('/auth/resend-verification', { method: 'POST' });
}

const NO_OPTIONS: AuthOptions = { turnstileSiteKey: null, email: false };

/** The last known options, so the login screen can draw right away. */
export function cachedOptions(): AuthOptions {
  try {
    return { ...NO_OPTIONS, ...(JSON.parse(storage((s) => s.getItem(OPTIONS_KEY)) ?? '{}') as Partial<AuthOptions>) };
  } catch {
    return NO_OPTIONS;
  }
}

export async function fetchOptions(): Promise<AuthOptions> {
  const options = { ...NO_OPTIONS, ...(await call<Partial<AuthOptions>>('/auth/options')) };
  storage((s) => s.setItem(OPTIONS_KEY, JSON.stringify(options)));
  return options;
}

/**
 * What the page address asks for. Emailed links open /app/?verify=… or /app/?reset=…,
 * and the desktop app opens /app/?mode=signup&from=desktop in the browser.
 */
function readLink() {
  const params = desktop ? new URLSearchParams() : new URLSearchParams(location.search);
  const mode = params.get('mode');
  const modes = ['signup', 'login', 'forgot'] as const;
  return {
    verify: params.get('verify'),
    reset: params.get('reset'),
    mode: modes.find((m) => m === mode) ?? null,
    fromDesktop: params.get('from') === 'desktop',
  };
}

export const link = readLink();

/** Removes one-time link details from the address bar, so a reload or a shared URL doesn't reuse them. */
export function clearLink() {
  if (desktop || !location.search) return;
  history.replaceState(history.state, '', location.pathname + location.hash);
}

/** The logged in account. Throws ApiError 401 when logged out, or status 0 when offline. */
export async function fetchMe() {
  try {
    const { user } = await call<Session>('/auth/me');
    remember(user);
    return user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) remember(null);
    throw error;
  }
}

export async function logOut() {
  try {
    await call('/auth/logout', { method: 'POST' });
  } finally {
    // forget the session here even if the server could not be reached
    remember(null);
  }
}

export async function deleteAccount(password: string) {
  await call('/auth/account', { method: 'DELETE', body: JSON.stringify({ password }) });
  remember(null);
}

/** A page of the ChordCraft website, such as '/terms'. */
export const siteHref = (path: string) => `${base}${path}`;

/** Click handler for website links: the desktop app opens them in the default browser. */
export function openInBrowser(event: { preventDefault(): void; currentTarget: { href: string } }) {
  if (!desktop) return; // the link opens in a new tab by itself
  event.preventDefault();
  const url = event.currentTarget.href;
  void import('@tauri-apps/plugin-opener').then((m) => m.openUrl(url));
}

/** Opens a page of the website in a new tab, or in the default browser from the desktop app. */
export function openSitePage(path: string) {
  const url = siteHref(path);
  if (desktop) void import('@tauri-apps/plugin-opener').then((m) => m.openUrl(url));
  else window.open(url, '_blank', 'noopener');
}
