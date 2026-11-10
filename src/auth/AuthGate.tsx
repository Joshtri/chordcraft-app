import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { notify, notifyError } from '../ui/toast';
import { useSettings, useThemeAttribute } from '../ui/hooks/useSettings';
import {
  ApiError,
  cachedOptions,
  cachedUser,
  clearLink,
  deleteAccount,
  fetchMe,
  fetchOptions,
  link,
  logOut,
  resendVerification,
  verifyEmail,
  type AuthOptions,
  type User,
} from './api';
import { AuthScreen, type Notice } from './AuthScreen';

interface Auth {
  user: User;
  /** True while the server could not be reached and the app runs on the saved account. */
  offline: boolean;
  /** Confirmation emails can be sent, so it makes sense to ask people to confirm. */
  emailEnabled: boolean;
  logOut(): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  resendVerification(): Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs <AuthGate>');
  return auth;
}

type State = { kind: 'checking' } | { kind: 'in'; user: User; offline: boolean } | { kind: 'out'; notice?: Notice };

// read once: the address bar is cleaned up right after
const resetToken = link.reset;

/**
 * Shows the app only to people who are logged in.
 * Opens straight away with the saved account, then checks with the server. Without internet,
 * a saved account keeps working, so the desktop app still opens offline after the first login.
 * Also finishes the links from emails: /app/?verify=… confirms the email, /app/?reset=… asks for a new password.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<AuthOptions>(cachedOptions);
  const [state, setState] = useState<State>(() => {
    if (resetToken) return { kind: 'out' };
    const saved = cachedUser();
    return saved ? { kind: 'in', user: saved, offline: false } : { kind: 'checking' };
  });

  useEffect(() => {
    let cancelled = false;
    clearLink();
    fetchOptions().then((o) => !cancelled && setOptions(o), () => {});
    if (resetToken) return;

    void (async () => {
      let notice: Notice | undefined;
      if (link.verify) {
        try {
          await verifyEmail(link.verify);
          notice = { tone: 'success', text: 'Email confirmed.' };
        } catch (error) {
          notice = { tone: 'error', text: error instanceof ApiError ? error.message : 'Something went wrong. Try again.' };
        }
      }
      try {
        const user = await fetchMe();
        if (cancelled) return;
        setState({ kind: 'in', user, offline: false });
        if (notice) (notice.tone === 'success' ? notify : notifyError)(notice.text);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          setState({ kind: 'out', notice: notice && { ...notice, text: notice.tone === 'success' ? 'Email confirmed. Log in to keep going.' : notice.text } });
        } else {
          // offline or a server hiccup: keep a saved account going, else ask to log in
          const saved = cachedUser();
          setState(saved ? { kind: 'in', user: saved, offline: true } : { kind: 'out', notice });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signOut = useCallback(async () => {
    await logOut().catch(() => {});
    setState({ kind: 'out' });
  }, []);

  const removeAccount = useCallback(async (password: string) => {
    await deleteAccount(password);
    setState({ kind: 'out', notice: { tone: 'info', text: 'Your account was deleted. Songs on this device were kept.' } });
  }, []);

  const auth = useMemo<Auth | null>(
    () =>
      state.kind === 'in'
        ? {
            user: state.user,
            offline: state.offline,
            emailEnabled: options.email,
            logOut: signOut,
            deleteAccount: removeAccount,
            resendVerification,
          }
        : null,
    [state, options.email, signOut, removeAccount],
  );

  if (state.kind === 'in' && auth) return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
  return (
    <SignedOut
      checking={state.kind === 'checking'}
      notice={state.kind === 'out' ? state.notice : undefined}
      options={options}
      resetToken={resetToken}
      onSignedIn={(user) => setState({ kind: 'in', user, offline: false })}
    />
  );
}

function SignedOut(props: Parameters<typeof AuthScreen>[0]) {
  const settings = useSettings();
  useThemeAttribute(settings.theme);
  return <AuthScreen {...props} />;
}
