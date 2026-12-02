import React, { useEffect, useMemo, useState } from 'react';
import { Download, ImageIcon, Mail, MessageCircle, Settings2 } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from '../../context/AppContext';
import { dbStore } from '../../services/dbStore';
import {
  MessageContext,
  buildVariables,
  copyInvoiceImage,
  downloadBlob,
  fillTemplate,
  gmailLink,
  normalisePhone,
  renderInvoiceImage,
  templatesFor,
  whatsappLink,
} from '../../services/messaging';
import { MessageChannel } from '../../types';
import { Button, EmptyState, Field, Input, Skeleton, Textarea, cx } from '../ui';
import { formatCurrency } from '../../utils/formatters';

interface SendMessageDialogProps {
  reminderId: string | null;
  channel: MessageChannel;
  onClose: () => void;
  /** When sending to several students one after another */
  queue?: { position: number; total: number; onNext: () => void };
}

/**
 * Pick a template, check the message, then copy the invoice image and open WhatsApp or Gmail
 * addressed to the student's contact with the message already written. The user pastes the image.
 */
export const SendMessageDialog: React.FC<SendMessageDialogProps> = ({ reminderId, channel, onClose, queue }) => {
  const { reminders, students, installments, invoices, payments, settings, addToast, setCurrentTab } = useApp();
  const reminder = reminders.find((r) => r.id === reminderId);
  const student = students.find((s) => s.id === reminder?.studentId);

  const ctx = useMemo<MessageContext | null>(() => {
    if (!reminder) return null;
    const paid = payments.filter((p) => p.studentId === reminder.studentId).reduce((s, p) => s + p.amount, 0);
    return {
      reminder,
      student,
      installments: installments.filter((i) => i.studentId === reminder.studentId),
      invoice: invoices.find((i) => i.studentId === reminder.studentId),
      balance: Math.max(0, (student?.totalProgramFee ?? 0) - paid),
      settings,
    };
  }, [reminder, student, installments, invoices, payments, settings]);

  const templates = templatesFor(settings.messageTemplates || [], channel);
  const [templateId, setTemplateId] = useState<string>('');
  const [recipient, setRecipient] = useState<'parent' | 'student'>('parent');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [imageError, setImageError] = useState(false);
  const [busy, setBusy] = useState(false);

  // Choose a sensible starting template: "Overdue" for overdue items, otherwise the first one
  useEffect(() => {
    if (!reminder) return;
    const preferred =
      templates.find((t) => (reminder.status === 'Overdue' ? /overdue/i : reminder.status === 'Due Today' ? /today/i : /friendly/i).test(t.name)) || templates[0];
    setTemplateId(preferred?.id || '');
    setEmail(reminder.studentEmail || student?.email || '');
    setRecipient(reminder.parentPhone ? 'parent' : 'student');
  }, [reminderId, channel]);

  // Fill the message whenever the template changes
  useEffect(() => {
    const t = templates.find((x) => x.id === templateId);
    if (!t || !ctx) return;
    const vars = buildVariables(ctx);
    setBody(fillTemplate(t.body, vars));
    setSubject(fillTemplate(t.subject, vars));
  }, [templateId, ctx]);

  // Draw the invoice image for the preview (and reuse it for copying)
  useEffect(() => {
    if (!ctx) return;
    let url = '';
    let cancelled = false;
    setImage(null);
    setImageError(false);
    renderInvoiceImage(ctx)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url });
      })
      .catch(() => !cancelled && setImageError(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ctx]);

  if (!reminderId || !reminder || !ctx) return null;

  const phone = recipient === 'parent' ? reminder.parentPhone || reminder.studentPhone : reminder.studentPhone || reminder.parentPhone;
  const phoneOk = normalisePhone(phone).length >= 11;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canSend = !!body.trim() && (channel === 'whatsapp' ? phoneOk : emailOk) && !busy;
  const fileName = `Invoice-${reminder.studentName.replace(/\s+/g, '-')}.png`;
  const isWhatsApp = channel === 'whatsapp';

  const send = async () => {
    if (!canSend) return;
    setBusy(true);
    // Copy first (the image is already drawn), then open the chat while the click still counts as the user's
    const blob = image?.blob;
    const copied = blob ? await copyInvoiceImage(Promise.resolve(blob)) : false;
    const link = isWhatsApp ? whatsappLink(phone, body) : gmailLink(email.trim(), subject, body);
    const win = window.open(link, '_blank', 'noopener');
    if (!copied && blob) downloadBlob(blob, fileName);

    try {
      dbStore.sendReminder(reminder.id, isWhatsApp ? 'WhatsApp' : 'Email', body);
    } catch {
      /* the message still went out; logging failure is not worth blocking on */
    }

    addToast(
      win === null ? 'warning' : 'success',
      win === null ? 'Allow pop-ups to open ' + (isWhatsApp ? 'WhatsApp' : 'Gmail') : `${isWhatsApp ? 'WhatsApp' : 'Gmail'} opened`,
      copied
        ? 'The invoice image is copied. Press Ctrl+V (Cmd+V on Mac) in the chat to attach it, then send.'
        : `The invoice image was downloaded as ${fileName}. Attach it in the ${isWhatsApp ? 'chat' : 'email'}.`
    );
    setBusy(false);
    if (queue) queue.onNext();
    else onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${isWhatsApp ? 'Send WhatsApp reminder' : 'Send email reminder'}${queue ? ` · ${queue.position} of ${queue.total}` : ''}`}
      subtitle={`${reminder.studentName} · ${reminder.installmentName} · ${formatCurrency(reminder.amountDue)}`}
      maxWidth="4xl"
      footer={
        <>
          <span className="mr-auto" />
          <Button variant="ghost" onClick={onClose}>
            {queue ? 'Stop' : 'Cancel'}
          </Button>
          {queue && (
            <Button onClick={queue.onNext}>
              Skip
            </Button>
          )}
          <Button variant="primary" icon={isWhatsApp ? MessageCircle : Mail} onClick={send} disabled={!canSend}>
            {busy ? 'Opening…' : `Copy invoice & open ${isWhatsApp ? 'WhatsApp' : 'Gmail'}`}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-6">
        <div className="space-y-5 min-w-0">
          {/* Recipient */}
          {isWhatsApp ? (
            <fieldset>
              <legend className="text-[13px] font-medium text-zinc-700 mb-1.5">Send to</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    { id: 'parent', label: reminder.parentName || 'Parent', sub: reminder.parentPhone },
                    { id: 'student', label: reminder.studentName, sub: reminder.studentPhone },
                  ] as const
                ).map((o) => (
                  <label
                    key={o.id}
                    className={cx(
                      'flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-shadow',
                      recipient === o.id ? 'bg-accent-soft shadow-[0_0_0_1.5px_var(--color-emerald-600)]' : 'bg-white shadow-card hover:shadow-hover',
                      !o.sub && 'opacity-50 pointer-events-none'
                    )}
                  >
                    <input type="radio" name="recipient" checked={recipient === o.id} onChange={() => setRecipient(o.id)} className="accent-emerald-600" disabled={!o.sub} />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-zinc-900 truncate">
                        {o.label} <span className="font-normal text-zinc-500">{o.id === 'parent' ? '(parent)' : '(student)'}</span>
                      </span>
                      <span className="block num text-xs text-zinc-500">{o.sub || 'No number on file'}</span>
                    </span>
                  </label>
                ))}
              </div>
              {!phoneOk && <p className="mt-1.5 text-xs text-red-700">This number looks incomplete. Update it on the student's record.</p>}
            </fieldset>
          ) : (
            <Field label="To" error={email && !emailOk ? 'Enter a valid email address' : null}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!email && !emailOk} />
            </Field>
          )}

          {/* Template */}
          <fieldset>
            <div className="flex items-center justify-between mb-1.5">
              <legend className="text-[13px] font-medium text-zinc-700">Template</legend>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setCurrentTab('settings');
                }}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden /> Manage templates
              </button>
            </div>
            {templates.length === 0 ? (
              <EmptyState title={`No ${isWhatsApp ? 'WhatsApp' : 'email'} templates yet`} className="rounded-xl bg-zinc-50 py-6" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplateId(t.id)}
                    aria-pressed={templateId === t.id}
                    className={cx(
                      'h-8 px-3.5 rounded-lg text-[13px] font-medium transition-[background-color,box-shadow]',
                      templateId === t.id ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-700 shadow-card hover:shadow-hover'
                    )}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </fieldset>

          {!isWhatsApp && (
            <Field label="Subject">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
            </Field>
          )}

          <Field label="Message">
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={isWhatsApp ? 9 : 11} className="leading-relaxed" />
          </Field>
        </div>

        {/* Invoice image */}
        <div>
          <p className="text-[13px] font-medium text-zinc-700 mb-1.5 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5" aria-hidden /> Invoice image
          </p>
          <div className="rounded-xl bg-zinc-100 p-2 shadow-card">
            {image ? (
              <img src={image.url} alt={`Fee invoice for ${reminder.studentName}`} className="w-full rounded-lg bg-white" />
            ) : imageError ? (
              <p className="px-3 py-10 text-center text-xs text-red-700">The invoice image couldn't be drawn. You can still send the message.</p>
            ) : (
              <Skeleton className="w-full aspect-[1240/1460] rounded-lg" />
            )}
          </div>
          {image && (
            <button
              type="button"
              onClick={() => downloadBlob(image.blob, fileName)}
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900"
            >
              <Download className="w-3.5 h-3.5" aria-hidden /> Download image
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
