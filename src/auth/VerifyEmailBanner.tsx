import { MailWarning, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/components/ui/Button';
import { cn, iconButtonClass } from '../ui/components/ui/recipes';
import { notify, notifyError } from '../ui/toast';
import { ApiError } from './api';
import { useAuth } from './AuthGate';

const DISMISSED_KEY = 'chordcraft.verifyBannerHidden';

/** Asks people to confirm their email, with a way to send the link again. Hidden for this session once closed. */
export function VerifyEmailBanner({ className }: { className?: string }) {
  const { user, offline, emailEnabled } = useAuth();
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISSED_KEY) === user.id;
    } catch {
      return false;
    }
  });

  if (user.emailVerified || !emailEnabled || offline || hidden) return null;

  function hide() {
    setHidden(true);
    try {
      sessionStorage.setItem(DISMISSED_KEY, user.id);
    } catch {
      // only hidden until reload
    }
  }

  return (
    <div
      role="region"
      aria-label="Confirm your email"
      className={cn('flex items-center gap-3 rounded-lg bg-accent-soft py-1.5 ps-3 pe-1.5 text-sm text-fg print:hidden', className)}
    >
      <MailWarning size={16} className="shrink-0 text-accent-fg" aria-hidden />
      <p className="min-w-0 flex-1 text-pretty">
        Confirm your email with the link we sent to <span className="font-semibold">{user.email}</span>.
      </p>
      <ResendButton />
      <button type="button" aria-label="Hide this message" onClick={hide} className={iconButtonClass('sm')}>
        <X size={15} aria-hidden />
      </button>
    </div>
  );
}

/** Sends the confirmation link again. Used by the banner and the settings menu. */
export function useResendVerification() {
  const { user, resendVerification } = useAuth();
  const [busy, setBusy] = useState(false);
  async function resend() {
    setBusy(true);
    try {
      await resendVerification();
      notify('Confirmation link sent', `Check ${user.email}, and the spam folder too.`);
    } catch (error) {
      notifyError('Couldn’t send the link', error instanceof ApiError ? error.message : 'Try again in a moment.');
    }
    setBusy(false);
  }
  return { busy, resend };
}

function ResendButton() {
  const { busy, resend } = useResendVerification();
  return (
    <Button variant="ghost" size="sm" disabled={busy} onClick={() => void resend()} className="shrink-0">
      {busy ? 'Sending…' : 'Send again'}
    </Button>
  );
}
