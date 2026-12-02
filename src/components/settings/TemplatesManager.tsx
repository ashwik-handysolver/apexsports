import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mail, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { buildVariables, fillTemplate } from '../../services/messaging';
import { TEMPLATE_FIELDS } from '../../data/defaultTemplates';
import { MessageChannel, MessageTemplate } from '../../types';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Badge, Button, Card, EmptyState, Field, Input, Textarea, cx } from '../ui';
import { timeAgo } from '../../utils/formatters';

const blank = (): MessageTemplate => ({
  id: `TPL-${Date.now().toString(36).toUpperCase()}`,
  name: '',
  channels: ['whatsapp', 'email'],
  subject: 'Fee reminder for {{studentName}}',
  body: 'Hi {{parentName}},\n\n{{amountDue}} for {{studentName}} ({{installmentName}}) is {{dueStatus}}.\n\nThank you,\n{{orgName}}',
  updatedAt: new Date().toISOString(),
});

const channelMeta: Record<MessageChannel, { label: string; icon: React.ElementType }> = {
  whatsapp: { label: 'WhatsApp', icon: MessageCircle },
  email: { label: 'Email', icon: Mail },
};

/** Settings → Message templates: create and edit the messages used by the WhatsApp and Email buttons. */
export const TemplatesManager: React.FC = () => {
  const { settings, reminders, students, installments, invoices, payments, addToast, refreshData } = useApp();
  const { isAdmin } = useAuth();
  const templates = settings.messageTemplates || [];

  const [selectedId, setSelectedId] = useState<string | null>(templates[0]?.id ?? null);
  const [draft, setDraft] = useState<MessageTemplate | null>(templates[0] ? { ...templates[0] } : null);
  const [isNew, setIsNew] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [touched, setTouched] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const lastFocus = useRef<'body' | 'subject'>('body');

  useEffect(() => {
    if (isNew) return;
    const t = templates.find((x) => x.id === selectedId) || templates[0];
    setDraft(t ? { ...t } : null);
    setSelectedId(t?.id ?? null);
    setTouched(false);
  }, [selectedId, settings.messageTemplates]);

  // Preview with a real student who has something due, so the template is checked against real data
  const sampleVars = useMemo(() => {
    const r = reminders.find((x) => x.status === 'Overdue') || reminders[0];
    if (!r) return null;
    const s = students.find((x) => x.id === r.studentId);
    const paid = payments.filter((p) => p.studentId === r.studentId).reduce((a, p) => a + p.amount, 0);
    return buildVariables({
      reminder: r,
      student: s,
      installments: installments.filter((i) => i.studentId === r.studentId),
      invoice: invoices.find((i) => i.studentId === r.studentId),
      balance: Math.max(0, (s?.totalProgramFee ?? 0) - paid),
      settings,
    });
  }, [reminders, students, installments, invoices, payments, settings]);

  const saved = templates.find((t) => t.id === draft?.id);
  const dirty = !!draft && (isNew || !saved || saved.name !== draft.name || saved.subject !== draft.subject || saved.body !== draft.body || saved.channels.join() !== draft.channels.join());
  const errors = draft
    ? {
        name: !draft.name.trim() ? 'Give the template a name' : templates.some((t) => t.id !== draft.id && t.name.trim().toLowerCase() === draft.name.trim().toLowerCase()) ? 'Another template has this name' : null,
        channels: draft.channels.length === 0 ? 'Choose at least one channel' : null,
        body: !draft.body.trim() ? 'Write the message' : null,
      }
    : { name: null, channels: null, body: null };
  const valid = !errors.name && !errors.channels && !errors.body;
  const unknown = draft ? [...new Set([...(draft.body + draft.subject).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).filter((k) => !TEMPLATE_FIELDS.some((f) => f.key === k)))] : [];

  const set = (patch: Partial<MessageTemplate>) => draft && setDraft({ ...draft, ...patch });

  const insertField = (key: string) => {
    if (!draft || !isAdmin) return;
    const token = `{{${key}}}`;
    const target = lastFocus.current === 'subject' && draft.channels.includes('email') ? subjectRef.current : bodyRef.current;
    const field = lastFocus.current === 'subject' && draft.channels.includes('email') ? 'subject' : 'body';
    const value = draft[field];
    const start = target?.selectionStart ?? value.length;
    const end = target?.selectionEnd ?? value.length;
    set({ [field]: value.slice(0, start) + token + value.slice(end) } as Partial<MessageTemplate>);
    requestAnimationFrame(() => {
      target?.focus();
      target?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = () => {
    setTouched(true);
    if (!draft || !valid) return;
    const next = { ...draft, name: draft.name.trim(), updatedAt: new Date().toISOString() };
    const list = isNew || !saved ? [...templates, next] : templates.map((t) => (t.id === next.id ? next : t));
    dbStore.saveMessageTemplates(list, `${isNew ? 'Created' : 'Edited'} template "${next.name}"`);
    refreshData();
    setIsNew(false);
    setSelectedId(next.id);
    addToast('success', 'Template saved', `"${next.name}" is ready to use on the Follow-ups page.`);
  };

  const remove = () => {
    if (!draft) return;
    const list = templates.filter((t) => t.id !== draft.id);
    dbStore.saveMessageTemplates(list, `Deleted template "${draft.name}"`);
    refreshData();
    setConfirmDelete(false);
    setIsNew(false);
    setSelectedId(list[0]?.id ?? null);
    addToast('info', 'Template deleted', `"${draft.name}" was removed.`);
  };

  const startNew = () => {
    const t = blank();
    setIsNew(true);
    setSelectedId(t.id);
    setDraft(t);
    setTouched(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
      {/* List */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-100">
          <p className="text-[13px] font-semibold text-zinc-900">
            Templates <span className="num font-normal text-zinc-500">{templates.length}</span>
          </p>
          {isAdmin && (
            <Button size="xs" variant="primary" icon={Plus} onClick={startNew}>
              New
            </Button>
          )}
        </div>
        <ul className="p-1.5 space-y-0.5">
          {isNew && draft && (
            <li className="px-3 py-2.5 rounded-xl bg-accent-soft text-[13px] font-medium text-zinc-900">{draft.name || 'Untitled template'}</li>
          )}
          {templates.map((t) => (
            <li key={t.id}>
              <button
                onClick={() => {
                  setIsNew(false);
                  setSelectedId(t.id);
                }}
                aria-current={!isNew && t.id === selectedId ? 'true' : undefined}
                className={cx('w-full text-left px-3 py-2.5 rounded-xl transition-colors', !isNew && t.id === selectedId ? 'bg-accent-soft' : 'hover:bg-zinc-50')}
              >
                <span className="block text-[13px] font-medium text-zinc-900 truncate">{t.name}</span>
                <span className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
                  {t.channels.map((ch) => {
                    const Icon = channelMeta[ch].icon;
                    return <Icon key={ch} className="w-3.5 h-3.5" aria-label={channelMeta[ch].label} />;
                  })}
                  <span>· edited {timeAgo(t.updatedAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {templates.length === 0 && !isNew && <EmptyState title="No templates yet" className="py-8" />}
      </Card>

      {/* Editor */}
      {draft ? (
        <Card className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Template name" required error={touched ? errors.name : null}>
              <Input value={draft.name} onChange={(e) => set({ name: e.target.value })} disabled={!isAdmin} placeholder="e.g. Second reminder" aria-invalid={touched && !!errors.name} />
            </Field>
            <fieldset>
              <legend className="block text-[13px] font-medium text-zinc-700 mb-1.5">Use for</legend>
              <div className="flex gap-2">
                {(Object.keys(channelMeta) as MessageChannel[]).map((ch) => {
                  const on = draft.channels.includes(ch);
                  const Icon = channelMeta[ch].icon;
                  return (
                    <label
                      key={ch}
                      className={cx(
                        'inline-flex items-center gap-2 h-9 px-3.5 rounded-lg text-[13px] font-medium transition-[background-color,box-shadow]',
                        on ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-600 shadow-card hover:shadow-hover',
                        !isAdmin && 'opacity-60 pointer-events-none'
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() => set({ channels: on ? draft.channels.filter((c) => c !== ch) : [...draft.channels, ch] })}
                      />
                      <Icon className="w-3.5 h-3.5" aria-hidden />
                      {channelMeta[ch].label}
                    </label>
                  );
                })}
              </div>
              {touched && errors.channels && <p className="text-xs text-red-700 mt-1.5">{errors.channels}</p>}
            </fieldset>
          </div>

          {draft.channels.includes('email') && (
            <Field label="Email subject">
              <Input ref={subjectRef} value={draft.subject} onFocus={() => (lastFocus.current = 'subject')} onChange={(e) => set({ subject: e.target.value })} disabled={!isAdmin} />
            </Field>
          )}

          <div>
            <Field label="Message" required error={touched ? errors.body : null}>
              <Textarea
                ref={bodyRef as any}
                value={draft.body}
                rows={9}
                onFocus={() => (lastFocus.current = 'body')}
                onChange={(e) => set({ body: e.target.value })}
                disabled={!isAdmin}
                className="leading-relaxed"
              />
            </Field>
            {isAdmin && (
              <div className="mt-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {TEMPLATE_FIELDS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertField(f.key)}
                      title={`Inserts {{${f.key}}}`}
                      className="h-7 px-2.5 rounded-md bg-zinc-100 text-xs text-zinc-700 hover:bg-accent-soft hover:text-zinc-900 transition-colors"
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {unknown.length > 0 && (
              <p className="mt-2 text-xs text-amber-700">
                Not recognised: {unknown.map((u) => `{{${u}}}`).join(', ')}. These will be sent as written.
              </p>
            )}
          </div>

          {sampleVars && (
            <div>
              <p className="text-[13px] font-medium text-zinc-700 mb-1.5">
                Preview <span className="font-normal text-zinc-500">with {sampleVars.studentName}'s details</span>
              </p>
              <div className="rounded-2xl rounded-bl-md bg-emerald-50 px-4 py-3 text-[13px] text-zinc-800 whitespace-pre-wrap leading-relaxed ring-1 ring-inset ring-emerald-100">
                {draft.channels.includes('email') && <p className="font-semibold mb-2">{fillTemplate(draft.subject, sampleVars)}</p>}
                {fillTemplate(draft.body, sampleVars) || <span className="text-zinc-500">Nothing to preview yet.</span>}
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="flex items-center gap-2 pt-1">
              {!isNew && saved && (
                <Button variant="ghost" icon={Trash2} onClick={() => setConfirmDelete(true)} className="text-red-700 hover:text-red-800">
                  Delete
                </Button>
              )}
              <span className="flex-1" />
              {dirty && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (isNew) {
                      setIsNew(false);
                      setSelectedId(templates[0]?.id ?? null);
                    } else setDraft(saved ? { ...saved } : null);
                    setTouched(false);
                  }}
                >
                  Discard
                </Button>
              )}
              <Button variant="primary" onClick={save} disabled={!dirty}>
                {isNew ? 'Create template' : 'Save changes'}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <EmptyState title="Select a template" />
        </Card>
      )}

      <ConfirmDialog
        open={confirmDelete}
        danger
        title={`Delete "${draft?.name}"?`}
        description="It will no longer be offered on the Follow-ups page. Messages already sent are not affected."
        confirmLabel="Delete template"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </div>
  );
};
