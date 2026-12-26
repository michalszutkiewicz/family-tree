import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/family';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2 sm:bottom-6 sm:right-6">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const accentClass =
          toast.type === 'success'
            ? 'border-emerald-200 text-emerald-700 dark:border-emerald-800/80 dark:text-emerald-300'
            : toast.type === 'error'
              ? 'border-red-200 text-red-700 dark:border-red-800/80 dark:text-red-300'
              : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200';

        return (
          <div
            key={toast.id}
            className={[
              'pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl border bg-white/95 px-3.5 py-2.5 text-sm shadow-lg backdrop-blur-md dark:bg-slate-900/95',
              accentClass,
            ].join(' ')}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-slate-800 dark:text-slate-100">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Zamknij powiadomienie"
              className="rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
