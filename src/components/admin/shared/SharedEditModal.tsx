import React, { useEffect } from 'react';
import { Loader2, X } from 'lucide-react';

export interface SharedEditModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
  submitLabel: string;
  cancelLabel?: string;
  isValid: boolean;
  saving?: boolean;
  error?: string | null;
  maxWidthClass?: string;
  extraActions?: React.ReactNode;
  children: React.ReactNode;
}

export function SharedEditModal({
  open,
  title,
  subtitle,
  onClose,
  onSubmit,
  submitLabel,
  cancelLabel = 'إلغاء',
  isValid,
  saving = false,
  error = null,
  maxWidthClass = 'max-w-2xl',
  extraActions,
  children,
}: SharedEditModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <form
        onSubmit={onSubmit}
        noValidate
        onClick={(e) => e.stopPropagation()}
        className={`glass-card w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl space-y-5`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--divider)] pb-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-lg font-extrabold text-[var(--ink)]">{title}</h2>
            {subtitle && (
              <p className="text-xs text-[var(--text-muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label={cancelLabel}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:text-[var(--ink)] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-bold text-[var(--danger)]">
            {error}
          </div>
        )}

        <div className="space-y-4">{children}</div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--divider)] pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--brand)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          {extraActions}
          <button
            type="submit"
            disabled={saving || !isValid}
            className="cursor-pointer inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--on-dark)] dark:text-[#07100E] hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitLabel}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
