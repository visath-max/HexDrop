import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'error' | 'success' | 'info';

export interface ToastData {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastPopupProps {
  toast: ToastData | null;
  onDismiss: () => void;
}

export function ToastPopup({ toast, onDismiss }: ToastPopupProps) {
  if (!toast) {
    return null;
  }

  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      aria-live={toast.variant === 'error' ? 'assertive' : 'polite'}
      className="hex-toast-in fixed top-14 min-[320px]:top-20 md:top-24 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] min-[320px]:w-[calc(100%-2rem)] max-w-lg glass-surface rounded-2xl shadow-xl px-4 py-3.5 flex items-start gap-3"
    >
      {toast.variant === 'error' && (
        <AlertCircle className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
      )}
      {toast.variant === 'success' && (
        <CheckCircle2 className="w-5 h-5 text-[var(--sage)] shrink-0 mt-0.5" aria-hidden="true" />
      )}
      {toast.variant === 'info' && (
        <Info className="w-5 h-5 text-[var(--sage)] shrink-0 mt-0.5" aria-hidden="true" />
      )}

      <p className="flex-1 min-w-0 text-xs sm:text-sm md:text-base font-medium text-[var(--text-primary)] break-words whitespace-normal leading-snug">
        {toast.message}
      </p>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-solid)] transition-colors shrink-0"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
