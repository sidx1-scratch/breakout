import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

const ICONS = {
  default: Info,
  success: CheckCircle2,
  error: AlertTriangle,
};

export function ToastHost() {
  const toasts = useAppStore((state) => state.toasts);
  const minimapVisible = useAppStore((state) => state.ui.minimapVisible);
  const dismissToast = useAppStore((state) => state.dismissToast);

  return (
    <div
      className={`toast-stack${minimapVisible ? ' has-minimap' : ''}`}
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const Icon = ICONS[toast.tone];
        return (
          <div className={`toast is-${toast.tone}`} key={toast.id} role="status">
            <span className="toast-icon">
              <Icon size={16} />
            </span>
            <div className="toast-copy">
              <strong>{toast.title}</strong>
              {toast.message ? <p>{toast.message}</p> : null}
            </div>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
