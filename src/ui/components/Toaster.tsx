import { Toast } from '@base-ui/react/toast';
import { X } from 'lucide-react';
import { cn } from './ui/recipes';

/**
 * Toasts stack at the bottom right. Each older toast sits 8px higher and 4%
 * smaller; hovering spreads them out. Only fades when motion is reduced.
 */
export function Toaster() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Portal>
      <Toast.Viewport className="fixed right-[max(20px,env(safe-area-inset-right))] bottom-[max(20px,env(safe-area-inset-bottom))] z-70 w-[min(360px,calc(100%-40px))] print:hidden">
        {toasts.map((toast) => (
          <Toast.Root
            key={toast.id}
            toast={toast}
            className={cn(
              'absolute inset-x-0 bottom-0 z-[calc(100_-_var(--toast-index))] flex items-start gap-2 rounded-lg py-3 ps-4 pe-2.5 shadow-popup',
              'bg-fg text-chrome data-[type=error]:bg-danger data-[type=error]:text-on-danger',
              'translate-y-[calc(var(--toast-index)*-8px)] scale-[calc(1_-_var(--toast-index)*0.04)]',
              'data-expanded:translate-y-[calc(var(--toast-offset-y)*-1_-_var(--toast-index)*8px)] data-expanded:scale-100',
              'transition-opacity duration-200 ease-out-strong data-limited:opacity-0',
              'data-starting-style:opacity-0 data-ending-style:opacity-0',
              'motion-safe:transition-[opacity,translate,scale] motion-safe:duration-300',
              'motion-safe:data-starting-style:translate-y-3 motion-safe:data-ending-style:translate-y-3 motion-safe:data-ending-style:duration-150',
            )}
          >
            <Toast.Content className="min-w-0 flex-1">
              <Toast.Title className="text-md leading-[1.4] font-semibold" />
              <Toast.Description className="mt-0.5 text-sm text-pretty" />
            </Toast.Content>
            <Toast.Close
              aria-label="Dismiss"
              className="inline-grid size-6 shrink-0 place-items-center rounded-sm text-inherit transition-colors duration-100 hover:bg-[color-mix(in_oklab,currentColor_16%,transparent)]"
            >
              <X size={14} aria-hidden />
            </Toast.Close>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
