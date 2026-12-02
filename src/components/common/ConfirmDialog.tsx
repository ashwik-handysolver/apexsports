import React, { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '../ui';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Centred confirmation for destructive or irreversible actions. Focus starts on Cancel. */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ open, title, description, confirmLabel, danger, onConfirm, onCancel }) => {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => cancelRef.current?.focus(), 0);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-[80] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="absolute inset-0 bg-forest-950/45 animate-fade-in" onClick={onCancel} />
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-pop animate-pop-in border-t-[3px] border-zinc-900">
        {danger && (
          <span className="mb-4 inline-flex w-9 h-9 items-center justify-center rounded-lg bg-red-50 text-red-600">
            <AlertTriangle className="w-4 h-4" aria-hidden />
          </span>
        )}
        <h2 id="confirm-title" className="display text-[24px] text-zinc-900">
          {title}
        </h2>
        <div className="mt-2 text-sm text-zinc-600">{description}</div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="h-8 px-3.5 rounded-lg text-[13px] font-semibold bg-white text-zinc-900 shadow-[inset_0_0_0_1px_var(--color-zinc-300)] hover:shadow-[inset_0_0_0_1px_var(--color-zinc-900)]"
          >
            Cancel
          </button>
          <Button variant={danger ? 'danger' : 'dark'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
