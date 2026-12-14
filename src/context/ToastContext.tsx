import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, tone }]);
      setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 left-4 sm:left-auto sm:right-5 sm:w-96 z-50 space-y-2"
      >
        {toasts.map((t) => {
          const Icon =
            t.tone === 'success'
              ? CheckCircle2
              : t.tone === 'error'
                ? AlertCircle
                : Info;
          const toneStyle =
            t.tone === 'success'
              ? {
                  borderColor: 'var(--success-border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink)',
                  iconColor: 'var(--success)',
                }
              : t.tone === 'error'
                ? {
                    borderColor: 'var(--danger-border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)',
                    iconColor: 'var(--danger)',
                  }
                : {
                    borderColor: 'var(--info-border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink)',
                    iconColor: 'var(--info)',
                  };

          return (
            <div
              key={t.id}
              style={{
                borderColor: toneStyle.borderColor,
                backgroundColor: toneStyle.backgroundColor,
                color: toneStyle.color,
              }}
              className="pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-[var(--shadow)]"
            >
              <div className="flex items-start gap-2.5">
                <Icon
                  className="h-4 w-4 mt-0.5 shrink-0"
                  style={{ color: toneStyle.iconColor }}
                />
                <span className="leading-6 font-medium">{t.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="إغلاق الإشعار"
                className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
