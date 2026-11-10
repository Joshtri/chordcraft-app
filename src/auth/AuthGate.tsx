import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSettings, useThemeAttribute } from '../ui/hooks/useSettings';
import { ApiError, cachedUser, deleteAccount, fetchMe, logOut, type User } from './api';
import { AuthScreen } from './AuthScreen';

interface Auth {
  user: User;
  /** True while the server could not be reached and the app runs on the saved account. */
  offline: boolean;
  logOut(): Promise<void>;
  deleteAccount(password: string): Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs <AuthGate>');
  return auth;
}

type State = { kind: 'checking' } | { kind: 'in'; user: User; offline: boolean } | { kind: 'out'; notice?: string };

/**
 * Shows the app only to people who are logged in.
 * Opens straight away with the saved account, then checks with the server. Without internet,
 * a saved account keeps working, so the desktop app still opens offline after the first login.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => {
    const saved = cachedUser();
    return saved ? { kind: 'in', user: saved, offline: false } : { kind: 'checking' };
  });

  useEffect(() => {
    let cancelled = false;
    fetchMe().then(
      (user) => !cancelled && setState({ kind: 'in', user, offline: false }),
      (error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          setState({ kind: 'out' });
        } else {
          // offline or a server hiccup: keep a saved account going, else ask to log in
          const saved = cachedUser();
          setState(saved ? { kind: 'in', user: saved, offline: true } : { kind: 'out' });
        }
      },
    );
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
    setState({ kind: 'out', notice: 'Your account was deleted. Songs on this device were kept.' });
  }, []);

  const auth = useMemo<Auth | null>(
    () =>
      state.kind === 'in'
        ? { user: state.user, offline: state.offline, logOut: signOut, deleteAccount: removeAccount }
        : null,
    [state, signOut, removeAccount],
  );

  if (state.kind === 'in' && auth) return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
  return (
    <SignedOut
      checking={state.kind === 'checking'}
      notice={state.kind === 'out' ? state.notice : undefined}
      onSignedIn={(user) => setState({ kind: 'in', user, offline: false })}
    />
  );
}

function SignedOut(props: { checking: boolean; notice?: string; onSignedIn: (user: User) => void }) {
  const settings = useSettings();
  useThemeAttribute(settings.theme);
  return <AuthScreen {...props} />;
}
