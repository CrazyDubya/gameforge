/** Toaster - Shows the messages sent with toast.success(), toast.error() and so on */

import { dismissToast, toasts } from '@/stores/uiStore';
import styles from './Toaster.module.css';

export function Toaster() {
  return (
    <div class={styles.toaster} aria-live="polite">
      {toasts.value.map(({ id, message, type, action }) => (
        <div key={id} class={`${styles.toast} ${styles[type]}`} role={type === 'error' ? 'alert' : 'status'}>
          <span>{message}</span>
          {action && (
            <button
              type="button"
              onClick={() => {
                action.onClick();
                dismissToast(id);
              }}
            >
              {action.label}
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={() => dismissToast(id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
