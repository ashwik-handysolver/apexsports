import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { CourtLines, Stripe, cx } from '../ui';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl';
}

/**
 * Slide-over panel used for every create / record workflow.
 * Keeps the page visible behind it, so operators never lose their place.
 */
export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, subtitle, children, footer, maxWidth = '2xl' }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prev;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const width = {
    sm: 'sm:max-w-sm',
    md: 'sm:max-w-md',
    lg: 'sm:max-w-lg',
    xl: 'sm:max-w-xl',
    '2xl': 'sm:max-w-xl',
    '3xl': 'sm:max-w-2xl',
    '4xl': 'sm:max-w-2xl',
    '5xl': 'sm:max-w-3xl',
  }[maxWidth];

  return (
    <div className="no-print fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-forest-950/45 animate-fade-in" onClick={onClose} />
      <div
        className={cx(
          'absolute inset-y-0 right-0 w-full flex flex-col bg-white shadow-sheet animate-sheet-in overflow-hidden',
          width
        )}
      >
        {/* Kit trim: club green with a lime band, like the hem of a match shirt */}
        <div className="h-1 shrink-0 bg-[linear-gradient(90deg,var(--color-forest-700)_0%,var(--color-forest-700)_76%,var(--color-lime)_76%,var(--color-lime)_86%,var(--color-forest-700)_86%)]" aria-hidden />
        <div className="relative isolate overflow-hidden flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-zinc-200">
          {/* Faint pitch markings behind the title */}
          <CourtLines kind="pitch" strokeWidth={1.2} className="pointer-events-none absolute -z-10 -right-14 -top-12 w-[300px] h-[180px] text-forest-600/[0.09]" />
          <div className="min-w-0">
            <h2 className="display text-[26px] text-zinc-900 flex items-center gap-2.5">
              <Stripe className="h-4 w-[6px]" />
              {title}
            </h2>
            {subtitle && <p className="text-[13px] text-zinc-500 mt-1.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin px-6 py-5">{children}</div>
        {footer && (
          <div className="px-6 py-3.5 border-t border-zinc-200 bg-zinc-50 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
