import { AlertDialog } from '@base-ui/react/alert-dialog';
import { LoaderCircle } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../ui/components/ui/Button';
import {
  backdropClass,
  buttonClass,
  dialogActionsClass,
  dialogClass,
  dialogTextClass,
  dialogTitleClass,
  inputClass,
} from '../ui/components/ui/recipes';
import { ApiError } from './api';
import { useAuth } from './AuthGate';

/** Asks for the password before deleting the account. Songs on the device stay. */
export function DeleteAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange(open: boolean): void }) {
  const { user, deleteAccount } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={backdropClass} />
        <AlertDialog.Popup className={dialogClass}>
          <AlertDialog.Title className={dialogTitleClass}>Delete your account?</AlertDialog.Title>
          <AlertDialog.Description className={dialogTextClass}>
            This removes {user.email} from ChordCraft and logs you out everywhere. Songs saved on this device are kept.
          </AlertDialog.Description>
          <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-semibold">
              Password
            </label>
            <input
              id={id}
              name="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
              className={inputClass()}
            />
            {error && (
              <p id={`${id}-error`} role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <div className={dialogActionsClass}>
              <AlertDialog.Close className={buttonClass({ variant: 'ghost' })} disabled={busy}>
                Cancel
              </AlertDialog.Close>
              <Button type="submit" variant="danger-solid" disabled={busy}>
                {busy && <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden />}
                {busy ? 'Deleting…' : 'Delete account'}
              </Button>
            </div>
          </form>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
