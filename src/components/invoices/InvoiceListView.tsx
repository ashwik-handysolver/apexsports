import React, { useState } from 'react';
import { CreditCard, Eye, FileText, Lock, MessageCircle, Plus, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Invoice } from '../../types';
import { normalisePhone } from '../../services/messaging';
import { StatusBadge } from '../common/StatusBadge';
import {
  ActionMenu,
  Button,
  Card,
  CountUp,
  EmptyState,
  PageHeader,
  SearchInput,
  SegmentedTabs,
  Stat,
  cx,
  tableClass,
  tdClass,
  thClass,
  theadClass,
  trClass,
  trClickable,
} from '../ui';
import { formatCompact, formatCurrency, formatDate, relativeDue } from '../../utils/formatters';

interface InvoiceListViewProps {
  onSelectInvoice: (invoiceId: string) => void;
  onOpenGenerateInvoice: () => void;
  onOpenRecordPayment: (studentId: string) => void;
}

const displayStatus = (inv: Invoice) => (inv.status === 'Generated' ? 'Open' : inv.status);

export const InvoiceListView: React.FC<InvoiceListViewProps> = ({ onSelectInvoice, onOpenGenerateInvoice, onOpenRecordPayment }) => {
  const { invoices, settings, addToast } = useApp();
  const { canEdit } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const q = search.trim().toLowerCase();
  const searched = invoices.filter((i) => !q || [i.invoiceNumber, i.studentName, i.programName, i.parentName].some((f) => f?.toLowerCase().includes(q)));
  const filtered = searched.filter((i) => status === 'all' || i.status === status);

  const billed = invoices.reduce((s, i) => s + i.totalFee, 0);
  const collected = invoices.reduce((s, i) => s + i.paidAmount, 0);
  const outstanding = invoices.reduce((s, i) => s + i.outstandingBalance, 0);

  /* Print uses the invoice viewer's print layout; the browser's dialog offers "Save as PDF". */
  const printInvoice = (inv: Invoice) => {
    onSelectInvoice(inv.id);
    setTimeout(() => window.print(), 350);
  };

  const sendInvoice = (inv: Invoice) => {
    const phone = normalisePhone(inv.parentPhone || inv.studentPhone);
    if (!phone) {
      addToast('error', 'No phone number', `Add a parent phone number for ${inv.studentName} first.`);
      return;
    }
    const text = `Hi ${inv.parentName}, here is the final invoice ${inv.invoiceNumber} for ${inv.studentName} (${inv.programName}). Balance due: ${formatCurrency(inv.outstandingBalance)} by ${formatDate(inv.dueDate)}. UPI: ${settings.upiId}. ${settings.orgName}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const actions = (inv: Invoice) => [
    { label: 'View invoice', icon: Eye, onSelect: () => onSelectInvoice(inv.id) },
    { label: 'Print or save as PDF', icon: Printer, onSelect: () => printInvoice(inv) },
    { label: 'Send to parent on WhatsApp', icon: MessageCircle, onSelect: () => sendInvoice(inv) },
    ...(canEdit
      ? [
          {
            label: 'Record payment',
            icon: CreditCard,
            disabled: inv.outstandingBalance <= 0,
            hint: 'This invoice is paid in full',
            onSelect: () => onOpenRecordPayment(inv.studentId),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Finance · final invoices"
        title="Invoices"
        description="Issued when a programme ends, with every payment already deducted."
        actions={
          canEdit && (
            <Button variant="primary" icon={Plus} onClick={onOpenGenerateInvoice}>
              Issue final invoice
            </Button>
          )
        }
      />

      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-zinc-200">
          <Stat label="Invoiced" value={<CountUp value={billed} format={formatCurrency} />} sub={`${invoices.length} invoices`} />
          <Stat label="Paid" value={<CountUp value={collected} format={formatCurrency} />} tone="green" />
          <Stat label="Balance due" value={<CountUp value={outstanding} format={formatCurrency} />} tone={outstanding > 0 ? 'red' : 'default'} sub={`${invoices.filter((i) => i.outstandingBalance > 0).length} invoices open`} />
        </div>
      </Card>

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SegmentedTabs
          label="Invoice status"
          value={status}
          onChange={setStatus}
          items={[
            { id: 'all', label: 'All', count: searched.length },
            { id: 'Generated', label: 'Open', count: searched.filter((i) => i.status === 'Generated').length },
            { id: 'Partially Paid', label: 'Partially paid', count: searched.filter((i) => i.status === 'Partially Paid').length },
            { id: 'Paid', label: 'Paid', count: searched.filter((i) => i.status === 'Paid').length },
          ]}
        />
        <div className="flex-1" />
        <SearchInput placeholder="Invoice no., student or parent" value={search} onChange={(e) => setSearch(e.target.value)} containerClassName="lg:w-72" aria-label="Search invoices" />
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={invoices.length === 0 ? 'No invoices yet' : 'No invoices match'}
          />
        ) : (
          <>
            <ul className="sm:hidden">
              {filtered.map((inv) => (
                <li key={inv.id} className="flex items-center gap-3 px-4 py-3 border-b border-zinc-100">
                  <button onClick={() => onSelectInvoice(inv.id)} className="min-w-0 flex-1 text-left">
                    <span className="flex justify-between gap-2">
                      <span className="text-[13px] font-medium text-zinc-900 truncate">{inv.studentName}</span>
                      <span className="num text-[13px] text-zinc-900 shrink-0">{formatCurrency(inv.outstandingBalance)}</span>
                    </span>
                    <span className="flex justify-between gap-2 text-xs text-zinc-500 mt-0.5">
                      <span className="font-mono">{inv.invoiceNumber}</span>
                      <span>{displayStatus(inv)}</span>
                    </span>
                  </button>
                  <ActionMenu label={`Actions for ${inv.invoiceNumber}`} items={actions(inv)} />
                </li>
              ))}
            </ul>
            <div className="hidden sm:block overflow-x-auto">
              <table className={tableClass}>
                <thead className={theadClass}>
                  <tr>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Student</th>
                    <th className={cx(thClass, 'hidden xl:table-cell')}>Issued</th>
                    <th className={thClass}>Due</th>
                    <th className={cx(thClass, 'text-right hidden xl:table-cell')}>Total</th>
                    <th className={cx(thClass, 'text-right')}>Paid</th>
                    <th className={cx(thClass, 'text-right')}>Balance</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((inv) => (
                    <tr key={inv.id} className={cx(trClass, trClickable)} onClick={() => onSelectInvoice(inv.id)}>
                      <td className={cx(tdClass, 'whitespace-nowrap')}>
                        <span className="font-mono text-[13px] text-zinc-900 inline-flex items-center gap-1.5">
                          {inv.invoiceNumber}
                          {inv.isLocked && <Lock className="w-3 h-3 text-zinc-500" aria-label="Locked" />}
                        </span>
                      </td>
                      <td className={cx(tdClass, 'max-w-[240px]')}>
                        <p className="font-medium text-zinc-900 truncate">{inv.studentName}</p>
                        <p className="text-xs text-zinc-500 truncate">{inv.programName}</p>
                      </td>
                      <td className={cx(tdClass, 'hidden xl:table-cell whitespace-nowrap text-zinc-600')}>{formatDate(inv.generatedDate)}</td>
                      <td className={cx(tdClass, 'whitespace-nowrap')}>
                        <p className="text-zinc-600">{formatDate(inv.dueDate)}</p>
                        {inv.outstandingBalance > 0 && <p className="text-xs text-zinc-500">{relativeDue(inv.dueDate)}</p>}
                      </td>
                      <td className={cx(tdClass, 'text-right num text-zinc-700 whitespace-nowrap hidden xl:table-cell')}>{formatCurrency(inv.totalFee)}</td>
                      <td className={cx(tdClass, 'text-right num text-emerald-700 whitespace-nowrap')}>{formatCurrency(inv.paidAmount)}</td>
                      <td className={cx(tdClass, 'text-right num text-[14px] font-bold whitespace-nowrap', inv.outstandingBalance > 0 ? 'text-zinc-900' : 'text-zinc-500')}>
                        {formatCurrency(inv.outstandingBalance)}
                      </td>
                      <td className={tdClass}>
                        <StatusBadge status={displayStatus(inv)} />
                      </td>
                      <td className={cx(tdClass, 'text-right')} onClick={(e) => e.stopPropagation()}>
                        <ActionMenu label={`Actions for ${inv.invoiceNumber}`} items={actions(inv)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};
