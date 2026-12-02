import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { OrgSettings } from '../../types';
import { Button, Card, Field, Input, PageHeader, Textarea, UnderlineTabs } from '../ui';
import { TemplatesManager } from './TemplatesManager';
import { SignatureSettings } from './SignatureSettings';

/** Plain text settings edited by the organisation form (templates and signature have their own tabs). */
type TextKey = Exclude<keyof OrgSettings, 'messageTemplates' | 'signatureImage'>;

const SECTIONS: { title: string; description: string; fields: { key: TextKey; label: string; wide?: boolean; long?: boolean; mono?: boolean }[] }[] = [
  {
    title: 'Organisation',
    description: 'Shown on the letterhead of every receipt and invoice.',
    fields: [
      { key: 'orgName', label: 'Display name', wide: true },
      { key: 'legalEntityName', label: 'Legal entity name', wide: true },
      { key: 'tagline', label: 'Tagline', wide: true },
      { key: 'email', label: 'Accounts email' },
      { key: 'phone', label: 'Phone' },
      { key: 'website', label: 'Website', wide: true },
    ],
  },
  {
    title: 'Address',
    description: 'Registered address for tax documents.',
    fields: [
      { key: 'addressLine1', label: 'Address line 1', wide: true },
      { key: 'addressLine2', label: 'Address line 2', wide: true },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State' },
      { key: 'pincode', label: 'PIN code' },
      { key: 'country', label: 'Country' },
    ],
  },
  {
    title: 'Tax',
    description: 'Printed on invoices and receipts.',
    fields: [
      { key: 'gstin', label: 'GSTIN', mono: true },
      { key: 'pan', label: 'PAN', mono: true },
    ],
  },
  {
    title: 'Bank and UPI',
    description: 'Payment instructions printed on invoices and used in reminder messages.',
    fields: [
      { key: 'bankName', label: 'Bank' },
      { key: 'accountHolderName', label: 'Account name' },
      { key: 'accountNumber', label: 'Account number', mono: true },
      { key: 'ifscCode', label: 'IFSC', mono: true },
      { key: 'upiId', label: 'UPI ID', mono: true, wide: true },
    ],
  },
  {
    title: 'Documents',
    description: 'Signatory and footer text on receipts and invoices. Upload the signature itself in the Signature tab.',
    fields: [
      { key: 'authorizedSignatoryName', label: 'Signatory name' },
      { key: 'authorizedSignatoryDesignation', label: 'Signatory title' },
      { key: 'receiptFooterNote', label: 'Receipt footer', wide: true, long: true },
      { key: 'invoiceFooterNote', label: 'Invoice footer', wide: true, long: true },
    ],
  },
];

const TEXT_KEYS = SECTIONS.flatMap((s) => s.fields.map((f) => f.key));

type Tab = 'organisation' | 'templates' | 'signature';

export const SettingsView: React.FC = () => {
  const { settings, addToast, refreshData } = useApp();
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>('organisation');
  const [form, setForm] = useState<OrgSettings>({ ...settings });

  useEffect(() => setForm({ ...settings }), [settings]);

  const dirty = TEXT_KEYS.some((k) => form[k] !== settings[k]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    try {
      const patch = Object.fromEntries(TEXT_KEYS.map((k) => [k, form[k]])) as Partial<OrgSettings>;
      dbStore.updateSettings(patch);
      addToast('success', 'Settings saved', 'New receipts and invoices will use these details.');
      refreshData();
    } catch (err: any) {
      addToast('error', 'Could not save', err.message);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <PageHeader eyebrow="Administration" title="Settings" description="Academy details, bank account, documents and reminder templates." />

      {!isAdmin && (
        <div className="flex items-center gap-2 rounded-xl bg-zinc-100 px-4 py-3 text-[13px] text-zinc-600">
          <Lock className="w-3.5 h-3.5" aria-hidden /> Only admins can change settings. Switch to an admin user to edit.
        </div>
      )}

      <UnderlineTabs
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        items={[
          { id: 'organisation', label: 'Organisation' },
          { id: 'templates', label: 'Message templates', count: settings.messageTemplates?.length ?? 0 },
          { id: 'signature', label: 'Signature' },
        ]}
      />

      {tab === 'templates' && <TemplatesManager />}
      {tab === 'signature' && <SignatureSettings />}

      {tab === 'organisation' && (
        <form onSubmit={save} className="space-y-6">
          {SECTIONS.map((section) => (
            <Card key={section.title} className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div>
                <h3 className="display text-[15px] text-zinc-900">{section.title}</h3>
              </div>
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {section.fields.map((f) => (
                  <Field key={f.key} label={f.label} className={f.wide ? 'sm:col-span-2' : undefined}>
                    {f.long ? (
                      <Textarea value={form[f.key] ?? ''} disabled={!isAdmin} rows={2} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                    ) : (
                      <Input value={form[f.key] ?? ''} disabled={!isAdmin} className={f.mono ? 'font-mono' : undefined} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                    )}
                  </Field>
                ))}
              </div>
            </Card>
          ))}

          {dirty && isAdmin && (
            <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 rounded-xl bg-forest-900 border-l-[3px] border-lime text-white pl-5 pr-2 py-2 shadow-pop animate-toast-in">
              <span className="text-[13px]">You have unsaved changes</span>
              <button type="button" onClick={() => setForm({ ...settings })} className="h-8 px-3 rounded-lg text-[13px] text-white/80 hover:text-white hover:bg-white/10">
                Discard
              </button>
              <Button variant="lime" size="sm" type="submit">
                Save
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
