import React, { useEffect } from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import { Button, IconButton } from '../ui';
import { ApexMark } from './Sidebar';
import { normalisePhone } from '../../services/messaging';
import { OrgSettings } from '../../types';

interface DocumentViewerProps {
  title: string;
  badge?: React.ReactNode;
  onClose: () => void;
  whatsapp?: { phone: string; text: string };
  children: React.ReactNode;
}

/** Full-screen paper preview with print and share actions (receipts, invoices). */
export const DocumentViewer: React.FC<DocumentViewerProps> = ({ title, badge, onClose, whatsapp, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const waHref = whatsapp
    ? `https://wa.me/${normalisePhone(whatsapp.phone)}?text=${encodeURIComponent(whatsapp.text)}`
    : undefined;

  return (
    <div className="print-root fixed inset-0 z-50 flex flex-col bg-forest-950/70 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-label={title}>
      <div className="no-print h-14 shrink-0 flex items-center gap-3 px-4 sm:px-6 bg-white border-b border-zinc-200/80">
        <IconButton icon={X} label="Close" onClick={onClose} className="-ml-2" />
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-medium text-zinc-900 font-mono truncate">{title}</span>
          {badge}
        </div>
        <div className="flex-1" />
        {waHref && (
          <a href={waHref} target="_blank" rel="noreferrer">
            <Button icon={MessageCircle}>
              <span className="hidden sm:inline">Send on WhatsApp</span>
            </Button>
          </a>
        )}
        <Button variant="primary" icon={Printer} onClick={() => window.print()}>
          <span className="hidden sm:inline">Print / PDF</span>
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-8 sm:py-10" onClick={onClose}>
        <div
          onClick={(e) => e.stopPropagation()}
          className="printable-document mx-auto w-full max-w-[780px] bg-white rounded-md shadow-pop px-6 py-8 sm:px-12 sm:py-12 animate-pop-in"
        >
          {children}
        </div>
      </div>
    </div>
  );
};

/** Organisation letterhead used at the top of every document. */
export const Letterhead: React.FC<{ settings: OrgSettings; docType: string; docNumber: string; meta: { label: string; value: React.ReactNode }[] }> = ({
  settings,
  docType,
  docNumber,
  meta,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
    <div className="flex items-start gap-3">
      <ApexMark className="w-10 h-10" />
      <div className="text-xs text-zinc-500 leading-relaxed">
        <p className="text-sm font-semibold text-zinc-900">{settings.orgName}</p>
        <p>{settings.legalEntityName}</p>
        <p>
          {settings.addressLine1}, {settings.city} {settings.pincode}
        </p>
        <p>
          GSTIN {settings.gstin} · PAN {settings.pan}
        </p>
      </div>
    </div>
    <div className="sm:text-right">
      <p className="display text-[30px] text-zinc-900">{docType}</p>
      <p className="font-mono text-[13px] text-zinc-500 mt-0.5">{docNumber}</p>
      <dl className="mt-3 text-xs space-y-0.5">
        {meta.map((m) => (
          <div key={m.label} className="flex sm:justify-end gap-2">
            <dt className="text-zinc-500">{m.label}</dt>
            <dd className="text-zinc-900 num">{m.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  </div>
);

/** Signature above the signatory's name. Uses the uploaded signature when there is one. */
export const SignatureBlock: React.FC<{ settings: OrgSettings; align?: 'left' | 'right' | 'center'; note?: string }> = ({ settings, align = 'right', note }) => (
  <div className={align === 'right' ? 'sm:text-right sm:ml-auto' : align === 'center' ? 'text-center mx-auto' : ''} style={{ width: 240 }}>
    <div className={`h-[72px] flex items-end ${align === 'right' ? 'sm:justify-end' : align === 'center' ? 'justify-center' : ''}`}>
      {settings.signatureImage ? (
        <img src={settings.signatureImage} alt={`Signature of ${settings.authorizedSignatoryName}`} className="max-h-[68px] max-w-[220px] object-contain" />
      ) : null}
    </div>
    <div className="h-px bg-zinc-900 mt-1" />
    <p className="mt-2 text-[13px] font-semibold text-zinc-900">{settings.authorizedSignatoryName}</p>
    <p className="text-xs text-zinc-500">{settings.authorizedSignatoryDesignation}</p>
    {note && <p className="text-xs text-zinc-500">{note}</p>}
  </div>
);