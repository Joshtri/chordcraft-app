import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { WindowControls, windowChrome } from '../ui/components/WindowControls';
import { Button } from '../ui/components/ui/Button';
import { cn, iconButtonClass, inputClass, inputShellClass } from '../ui/components/ui/recipes';
import { ApiError, knownDevice, logIn, openInBrowser, signUp, siteHref, type User } from './api';

type Mode = 'signup' | 'login';

const COPY = {
  signup: {
    title: 'Create your free account',
    lead: 'Your songs stay on this device. The account only keeps your email.',
    submit: 'Create account',
    busy: 'Creating account…',
    switchText: 'Already have an account?',
    switchAction: 'Log in',
  },
  login: {
    title: 'Log in to ChordCraft',
    lead: 'Welcome back. Your songs are right where you left them.',
    submit: 'Log in',
    busy: 'Logging in…',
    switchText: 'New to ChordCraft?',
    switchAction: 'Create an account',
  },
} as const;

const labelClass = 'text-sm font-semibold text-fg';
const card = 'w-full max-w-[380px] rounded-xl border border-transparent bg-surface p-6 shadow-panel sm:p-8';

interface Props {
  /** Waiting for the server to say whether the saved session still works. */
  checking: boolean;
  notice?: string;
  onSignedIn(user: User): void;
}

/** The sign up and log in screen shown before the app. */
export function AuthScreen({ checking, notice, onSignedIn }: Props) {
  const [mode, setMode] = useState<Mode>(() => (knownDevice() ? 'login' : 'signup'));
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: 'email' | 'password' | 'form'; message: string } | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const ids = { email: useId(), password: useId(), hint: useId(), error: useId() };
  const copy = COPY[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    // checked here first, so simple slips don't wait for the network
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError({ field: 'email', message: 'Enter an email address like name@example.com.' });
      emailRef.current?.focus();
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError({ field: 'password', message: 'Use at least 8 characters for your password.' });
      passwordRef.current?.focus();
      return;
    }
    if (!password) {
      setError({ field: 'password', message: 'Enter your password.' });
      passwordRef.current?.focus();
      return;
    }

    setBusy(true);
    setError(null);
    try {
      onSignedIn(await (mode === 'signup' ? signUp(email, password) : logIn(email, password)));
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, 'unknown', 'Something went wrong. Try again.');
      if (err.code === 'invalid_email' || err.code === 'email_taken') {
        setError({ field: 'email', message: err.message });
        emailRef.current?.focus();
      } else if (err.code === 'weak_password' || err.code === 'long_password' || err.code === 'invalid_credentials') {
        setError({ field: 'password', message: err.message });
        passwordRef.current?.select();
      } else {
        setError({ field: 'form', message: err.message });
      }
      setBusy(false);
    }
  }

  function switchMode() {
    setMode((m) => (m === 'signup' ? 'login' : 'signup'));
    setError(null);
    emailRef.current?.focus();
  }

  const fieldError = (field: 'email' | 'password') => (error?.field === field ? error.message : null);

  return (
    <div className="flex h-dvh flex-col bg-chrome text-fg">
      {windowChrome !== 'none' && (
        <header data-tauri-drag-region className="flex h-(--titlebar-h) shrink-0 justify-end select-none">
          <WindowControls />
        </header>
      )}

      <main className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-10 sm:justify-center">
        <div className="mb-6 flex items-center gap-2">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width={28} height={28} className="size-7" />
          <span className="text-lg font-bold tracking-[-0.01em]">ChordCraft</span>
        </div>

        {checking ? (
          <div className={card} aria-busy="true" aria-label="Checking your account">
            <div className="flex flex-col gap-4 motion-safe:animate-pulse">
              <div className="h-6 w-3/4 rounded-sm bg-hover" />
              <div className="h-4 w-full rounded-sm bg-hover" />
              <div className="mt-2 h-8 w-full rounded-md bg-hover" />
              <div className="h-8 w-full rounded-md bg-hover" />
              <div className="h-8 w-full rounded-md bg-sunken" />
            </div>
          </div>
        ) : (
          <div className={card}>
            <h1 className="text-xl font-bold tracking-[-0.01em] text-balance">{copy.title}</h1>
            <p className="mt-2 text-md text-pretty text-fg-muted">{copy.lead}</p>

            {notice && !error && (
              <p role="status" className="mt-4 rounded-md bg-accent-soft px-3 py-2 text-sm text-fg">
                {notice}
              </p>
            )}

            <form noValidate onSubmit={(e) => void submit(e)} className="mt-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={ids.email} className={labelClass}>
                  Email
                </label>
                <input
                  ref={emailRef}
                  id={ids.email}
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  required
                  aria-invalid={!!fieldError('email')}
                  aria-describedby={fieldError('email') ? `${ids.email}-error` : undefined}
                  onChange={() => error?.field === 'email' && setError(null)}
                  className={inputClass()}
                />
                {fieldError('email') && (
                  <p id={`${ids.email}-error`} className="text-sm text-danger">
                    {fieldError('email')}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={ids.password} className={labelClass}>
                  Password
                </label>
                <div
                  className={cn(
                    inputShellClass,
                    'pe-0.5 text-fg',
                    fieldError('password') && 'border-danger focus-within:border-danger',
                  )}
                >
                  <input
                    ref={passwordRef}
                    id={ids.password}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'signup' ? 8 : undefined}
                    aria-invalid={!!fieldError('password')}
                    aria-describedby={
                      fieldError('password') ? `${ids.password}-error` : mode === 'signup' ? ids.hint : undefined
                    }
                    onChange={() => error?.field === 'password' && setError(null)}
                    className="min-h-8 min-w-0 flex-1 bg-transparent ps-2.5 text-md outline-none pointer-coarse:text-base"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                    className={iconButtonClass('sm')}
                  >
                    {showPassword ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                  </button>
                </div>
                {fieldError('password') ? (
                  <p id={`${ids.password}-error`} className="text-sm text-danger">
                    {fieldError('password')}
                  </p>
                ) : (
                  mode === 'signup' && (
                    <p id={ids.hint} className="text-sm text-fg-muted">
                      At least 8 characters.
                    </p>
                  )
                )}
              </div>

              {error?.field === 'form' && (
                <p id={ids.error} role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
                  {error.message}
                </p>
              )}

              <Button type="submit" variant="primary" block disabled={busy} className="mt-2 min-h-9">
                {busy && <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden />}
                {busy ? copy.busy : copy.submit}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-fg-muted">
              {copy.switchText}{' '}
              <button
                type="button"
                onClick={switchMode}
                className="rounded-xs font-semibold text-accent-fg underline-offset-2 hover:underline"
              >
                {copy.switchAction}
              </button>
            </p>
          </div>
        )}

        {mode === 'signup' && !checking && (
          <p className="mt-6 max-w-[380px] text-center text-xs text-pretty text-fg-muted">
            By creating an account you agree to the{' '}
            <a
              href={siteHref('/terms')}
              target="_blank"
              rel="noreferrer"
              onClick={openInBrowser}
              className="underline underline-offset-2"
            >
              terms
            </a>{' '}
            and{' '}
            <a
              href={siteHref('/privacy')}
              target="_blank"
              rel="noreferrer"
              onClick={openInBrowser}
              className="underline underline-offset-2"
            >
              privacy policy
            </a>
            .
          </p>
        )}
      </main>
    </div>
  );
}
