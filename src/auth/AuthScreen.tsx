import { Eye, EyeOff, LoaderCircle, MailCheck } from 'lucide-react';
import { useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { WindowControls, windowChrome } from '../ui/components/WindowControls';
import { Button } from '../ui/components/ui/Button';
import { cn, iconButtonClass, inputClass, inputShellClass } from '../ui/components/ui/recipes';
import {
  ApiError,
  desktop,
  forgotPassword,
  knownDevice,
  link,
  logIn,
  openInBrowser,
  openSitePage,
  resetPassword,
  signUp,
  siteHref,
  type AuthOptions,
  type User,
} from './api';
import { useTurnstile } from './useTurnstile';

type Mode = 'signup' | 'login' | 'forgot' | 'reset';

export interface Notice {
  tone: 'info' | 'success' | 'error';
  text: string;
}

interface Props {
  /** Waiting for the server to say whether the saved session still works. */
  checking: boolean;
  notice?: Notice;
  options: AuthOptions;
  /** From an emailed "choose a new password" link. */
  resetToken: string | null;
  onSignedIn(user: User): void;
}

const labelClass = 'text-sm font-semibold text-fg';
const card = 'w-full max-w-[380px] rounded-xl border border-transparent bg-surface p-6 shadow-panel sm:p-8';
const linkButton = 'rounded-xs font-semibold text-accent-fg underline-offset-2 hover:underline';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BOT_FAILED = 'We couldn’t confirm you’re a person. Reload the page and try again.';

type FieldError = { field: 'email' | 'password' | 'form'; message: string } | null;

const asApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, 'unknown', 'Something went wrong. Try again.'));

/** The sign up, log in and password reset screens shown before the app. */
export function AuthScreen({ checking, notice, options, resetToken, onSignedIn }: Props) {
  const [mode, setMode] = useState<Mode>((): Mode => {
    if (resetToken) return 'reset';
    return link.mode ?? (knownDevice() ? 'login' : 'signup');
  });
  // the reset link only shows its notice until someone switches screens
  const [shownNotice, setShownNotice] = useState(notice);
  const go = (next: Mode) => {
    setShownNotice(undefined);
    setMode(next);
  };

  // Turnstile can't run inside the desktop window, so these steps happen in the browser there
  const signupInBrowser = desktop && !!options.turnstileSiteKey;

  let content: ReactNode;
  if (mode === 'signup' && signupInBrowser) {
    content = (
      <BrowserStep
        title="Create your free account"
        lead="Sign up takes a minute in your browser. Then come back here and log in."
        button="Open sign up page"
        path="/app/?mode=signup&from=desktop"
        footer={<Switch text="Already have an account?" action="Log in" onClick={() => go('login')} />}
      />
    );
  } else if (mode === 'signup' || mode === 'login') {
    content = (
      <CredentialsForm
        key={mode}
        mode={mode}
        notice={shownNotice}
        options={options}
        onSignedIn={onSignedIn}
        onMode={go}
      />
    );
  } else if (mode === 'forgot' && desktop) {
    content = (
      <BrowserStep
        title="Reset your password"
        lead="Choose a new password in your browser, then log in here with it."
        button="Open reset page"
        path="/app/?mode=forgot"
        footer={<Switch text="Remembered it?" action="Back to log in" onClick={() => go('login')} />}
      />
    );
  } else if (mode === 'forgot') {
    content = <ForgotForm options={options} onMode={go} />;
  } else {
    content = <ResetForm token={resetToken ?? ''} onSignedIn={onSignedIn} onMode={go} />;
  }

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
          <div className={card}>{content}</div>
        )}

        {mode === 'signup' && !checking && !signupInBrowser && (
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

/* ---------- pieces ---------- */

function Head({ title, lead }: { title: string; lead: ReactNode }) {
  return (
    <>
      <h1 className="text-xl font-bold tracking-[-0.01em] text-balance">{title}</h1>
      <p className="mt-2 text-md text-pretty text-fg-muted">{lead}</p>
    </>
  );
}

function NoticeBox({ notice }: { notice: Notice }) {
  return (
    <p
      role={notice.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mt-4 rounded-md px-3 py-2 text-sm',
        notice.tone === 'error' ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-fg',
      )}
    >
      {notice.text}
    </p>
  );
}

function FormError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
      {message}
    </p>
  );
}

function Switch({ text, action, onClick }: { text?: string; action: string; onClick(): void }) {
  return (
    <p className="mt-6 text-center text-sm text-fg-muted">
      {text && `${text} `}
      <button type="button" onClick={onClick} className={linkButton}>
        {action}
      </button>
    </p>
  );
}

/** The Turnstile box (invisible unless it needs a click), with a hint when it does. */
function BotCheck({ bot }: { bot: ReturnType<typeof useTurnstile> }) {
  return (
    <>
      <div ref={bot.ref} />
      {bot.needsClick && (
        <p role="status" className="mt-1.5 text-sm text-fg-muted">
          Tick the box to show you’re a person.
        </p>
      )}
    </>
  );
}

function Submit({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <Button type="submit" variant="primary" block disabled={busy} className="mt-2 min-h-9">
      {busy && <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden />}
      {busy ? busyLabel : label}
    </Button>
  );
}

function EmailField(props: { inputRef: RefObject<HTMLInputElement | null>; error: string | null; onEdit(): void; autoFocus?: boolean }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>
        Email
      </label>
      <input
        ref={props.inputRef}
        id={id}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus={props.autoFocus ?? true}
        required
        aria-invalid={!!props.error}
        aria-describedby={props.error ? `${id}-error` : undefined}
        onChange={props.onEdit}
        className={inputClass()}
      />
      {props.error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {props.error}
        </p>
      )}
    </div>
  );
}

function PasswordField(props: {
  inputRef: RefObject<HTMLInputElement | null>;
  label: string;
  isNew: boolean;
  error: string | null;
  onEdit(): void;
  autoFocus?: boolean;
  /** Shown on the right of the label, such as a "Forgot password?" link. */
  aside?: ReactNode;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className={labelClass}>
          {props.label}
        </label>
        {props.aside}
      </div>
      <div className={cn(inputShellClass, 'pe-0.5 text-fg', props.error && 'border-danger focus-within:border-danger')}>
        <input
          ref={props.inputRef}
          id={id}
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete={props.isNew ? 'new-password' : 'current-password'}
          autoFocus={props.autoFocus}
          required
          minLength={props.isNew ? 8 : undefined}
          aria-invalid={!!props.error}
          aria-describedby={props.error ? `${id}-error` : props.isNew ? `${id}-hint` : undefined}
          onChange={props.onEdit}
          className="min-h-8 min-w-0 flex-1 bg-transparent ps-2.5 text-md outline-none pointer-coarse:text-base"
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className={iconButtonClass('sm')}
        >
          {visible ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
        </button>
      </div>
      {props.error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {props.error}
        </p>
      ) : (
        props.isNew && (
          <p id={`${id}-hint`} className="text-sm text-fg-muted">
            At least 8 characters.
          </p>
        )
      )}
    </div>
  );
}

/** Checks the email and password before anything is sent. Returns the first problem. */
function checkInput(email: string | null, password: string | null, isNew: boolean): FieldError {
  if (email !== null && !EMAIL.test(email)) return { field: 'email', message: 'Enter an email address like name@example.com.' };
  if (password !== null && isNew && password.length < 8) {
    return { field: 'password', message: 'Use at least 8 characters for your password.' };
  }
  if (password !== null && !password) return { field: 'password', message: 'Enter your password.' };
  return null;
}

/** Shows a server error next to the field it is about. */
function fieldFor(err: ApiError): FieldError {
  if (err.code === 'invalid_email' || err.code === 'email_taken') return { field: 'email', message: err.message };
  if (['weak_password', 'long_password', 'invalid_credentials'].includes(err.code)) {
    return { field: 'password', message: err.message };
  }
  return { field: 'form', message: err.message };
}

/* ---------- screens ---------- */

const COPY = {
  signup: {
    title: 'Create your free account',
    lead: 'Your songs stay on this device. The account only keeps your email.',
    submit: 'Create account',
    busy: 'Creating account…',
  },
  login: {
    title: 'Log in to ChordCraft',
    lead: 'Welcome back. Your songs are right where you left them.',
    submit: 'Log in',
    busy: 'Logging in…',
  },
} as const;

function CredentialsForm(props: {
  mode: 'signup' | 'login';
  notice?: Notice;
  options: AuthOptions;
  onSignedIn(user: User): void;
  onMode(mode: Mode): void;
}) {
  const { mode, options } = props;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FieldError>(null);
  const [created, setCreated] = useState<User | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const formErrorId = useId();
  const bot = useTurnstile(mode === 'signup' ? options.turnstileSiteKey : null, 'signup');
  const copy = COPY[mode];

  function show(problem: FieldError) {
    setError(problem);
    if (problem?.field === 'email') emailRef.current?.focus();
    if (problem?.field === 'password') passwordRef.current?.select();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const problem = checkInput(email, password, mode === 'signup');
    if (problem) return show(problem);

    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') {
        props.onSignedIn(await logIn(email, password));
        return;
      }
      const token = await bot.getToken();
      if (bot.on && !token) throw new ApiError(403, 'bot_check_failed', BOT_FAILED);
      const user = await signUp(email, password, token ?? undefined);
      // opened from the desktop app: point back there instead of starting the web app
      if (link.fromDesktop) setCreated(user);
      else props.onSignedIn(user);
    } catch (e) {
      show(fieldFor(asApiError(e)));
      bot.reset();
      setBusy(false);
    }
  }

  if (created) {
    return (
      <div className="flex flex-col">
        <MailCheck size={28} className="text-accent-fg" aria-hidden />
        <div className="mt-4">
          <Head
            title="Your account is ready"
            lead={
              <>
                Go back to the ChordCraft app and log in with <span className="font-semibold text-fg">{created.email}</span>.
                {options.email && ' We also sent you an email to confirm your address.'}
              </>
            }
          />
        </div>
        <Button variant="ghost" block className="mt-6 min-h-9" onClick={() => props.onSignedIn(created)}>
          Use ChordCraft in this browser instead
        </Button>
      </div>
    );
  }

  return (
    <>
      <Head title={copy.title} lead={copy.lead} />
      {props.notice && !error && <NoticeBox notice={props.notice} />}

      <form noValidate onSubmit={(e) => void submit(e)} className="mt-6 flex flex-col gap-4">
        <EmailField inputRef={emailRef} error={error?.field === 'email' ? error.message : null} onEdit={() => error?.field === 'email' && setError(null)} />
        <PasswordField
          inputRef={passwordRef}
          label="Password"
          isNew={mode === 'signup'}
          error={error?.field === 'password' ? error.message : null}
          onEdit={() => error?.field === 'password' && setError(null)}
          aside={
            mode === 'login' &&
            options.email && (
              <button type="button" onClick={() => props.onMode('forgot')} className={cn(linkButton, 'text-sm font-medium')}>
                Forgot password?
              </button>
            )
          }
        />

        {error?.field === 'form' && <FormError id={formErrorId} message={error.message} />}

        <div>
          <BotCheck bot={bot} />
          <Submit busy={busy} label={copy.submit} busyLabel={copy.busy} />
        </div>
      </form>

      {mode === 'signup' ? (
        <Switch text="Already have an account?" action="Log in" onClick={() => props.onMode('login')} />
      ) : (
        <Switch text="New to ChordCraft?" action="Create an account" onClick={() => props.onMode('signup')} />
      )}
    </>
  );
}

function ForgotForm({ options, onMode }: { options: AuthOptions; onMode(mode: Mode): void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FieldError>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const formErrorId = useId();
  const bot = useTurnstile(options.turnstileSiteKey, 'forgot');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    const problem = checkInput(email, null, false);
    if (problem) {
      setError(problem);
      emailRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const token = await bot.getToken();
      if (bot.on && !token) throw new ApiError(403, 'bot_check_failed', BOT_FAILED);
      await forgotPassword(email, token ?? undefined);
      setSentTo(email);
    } catch (e) {
      const err = asApiError(e);
      setError(err.code === 'invalid_email' ? { field: 'email', message: err.message } : { field: 'form', message: err.message });
      bot.reset();
    }
    setBusy(false);
  }

  if (sentTo) {
    return (
      <div className="flex flex-col">
        <MailCheck size={28} className="text-accent-fg" aria-hidden />
        <div className="mt-4" role="status">
          <Head
            title="Check your email"
            lead={
              <>
                If <span className="font-semibold text-fg">{sentTo}</span> has a ChordCraft account, we sent it a link to
                choose a new password. The link works for 1 hour. Check your spam folder if you don’t see it.
              </>
            }
          />
        </div>
        <Switch action="Back to log in" onClick={() => onMode('login')} />
      </div>
    );
  }

  return (
    <>
      <Head title="Reset your password" lead="Enter the email you signed up with. We’ll send you a link to choose a new password." />
      <form noValidate onSubmit={(e) => void submit(e)} className="mt-6 flex flex-col gap-4">
        <EmailField inputRef={emailRef} error={error?.field === 'email' ? error.message : null} onEdit={() => error?.field === 'email' && setError(null)} />
        {error?.field === 'form' && <FormError id={formErrorId} message={error.message} />}
        <div>
          <BotCheck bot={bot} />
          <Submit busy={busy} label="Send reset link" busyLabel="Sending…" />
        </div>
      </form>
      <Switch text="Remembered it?" action="Back to log in" onClick={() => onMode('login')} />
    </>
  );
}

function ResetForm({ token, onSignedIn, onMode }: { token: string; onSignedIn(user: User): void; onMode(mode: Mode): void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<(FieldError & { code?: string }) | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const formErrorId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    const problem = checkInput(null, password, true);
    if (problem) {
      setError(problem);
      passwordRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await resetPassword(token, password));
    } catch (e) {
      const err = asApiError(e);
      setError({ ...fieldFor(err)!, code: err.code });
      setBusy(false);
    }
  }

  return (
    <>
      <Head title="Choose a new password" lead="You’ll be logged in with it right away. Other devices are logged out." />
      <form noValidate onSubmit={(e) => void submit(e)} className="mt-6 flex flex-col gap-4">
        <PasswordField
          inputRef={passwordRef}
          label="New password"
          isNew
          autoFocus
          error={error?.field === 'password' ? error.message : null}
          onEdit={() => error?.field === 'password' && setError(null)}
        />
        {error?.field === 'form' && <FormError id={formErrorId} message={error.message} />}
        <Submit busy={busy} label="Save new password" busyLabel="Saving…" />
      </form>
      {error?.code === 'invalid_link' ? (
        <Switch action="Send a new link" onClick={() => onMode('forgot')} />
      ) : (
        <Switch text="Remembered it?" action="Back to log in" onClick={() => onMode('login')} />
      )}
    </>
  );
}

/** Desktop only: a step that happens on the website, opened in the default browser. */
function BrowserStep(props: { title: string; lead: string; button: string; path: string; footer: ReactNode }) {
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Head title={props.title} lead={props.lead} />
      <Button
        variant="primary"
        block
        className="mt-6 min-h-9"
        onClick={() => {
          openSitePage(props.path);
          setOpened(true);
        }}
      >
        {props.button}
      </Button>
      {opened && (
        <p role="status" className="mt-3 text-center text-sm text-fg-muted">
          Opened in your browser.
        </p>
      )}
      {props.footer}
    </>
  );
}
