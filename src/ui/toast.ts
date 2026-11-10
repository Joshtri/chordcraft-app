import { Toast } from '@base-ui/react/toast';

/** One toast manager for the whole app, so any module can show a message. */
export const toastManager = Toast.createToastManager();

export function notify(title: string, description?: string) {
  toastManager.add({ title, description, timeout: 3200 });
}

export function notifyError(title: string, description?: string) {
  toastManager.add({ title, description, type: 'error', timeout: 6000, priority: 'high' });
}
