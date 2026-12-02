import React, { useState } from 'react';
import { CreditCard, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../common/StatusBadge';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SearchInput,
  SegmentedTabs,
  cx,
  tableClass,
  tdClass,
  thClass,
  theadClass,
  trClass,
  trClickable,
} from '../ui';
import { formatCompact, formatCurrency, formatDate, shortMode } from '../../utils/formatters';

interface PaymentListViewProps {
  onOpenRecordPayment: () => void;
  onSelectReceipt: (receiptId: string) => void;
}

const MODES = ['Bank Transfer / NEFT / RTGS / IMPS', 'Razorpay', 'QR Code', 'Cash', 'Other'];

export const PaymentListView: React.FC<PaymentListViewProps> = ({ onOpenRecordPayment, onSelectReceipt }) => {
  const { payments, invoices, students } = useApp();
  const sportOf = React.useMemo(() => new Map(students.map((s) => [s.id, s.sport])), [students]);
  // A payment is linked to the final invoice that deducted it, once that invoice exists
  const invoiceFor = new Map(invoices.flatMap((inv) => inv.knockedOffPayments.map((k) => [k.paymentId, inv.invoiceNumber] as const)));
  const { canEdit } = useAuth();
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('all');

  const q = search.trim().toLowerCase();
  const searched = payments.filter(
    (p) =>
      !q ||
      [p.studentName, p.paymentId, p.receiptNumber, p.transactionReference, p.programName].some((f) => f?.toLowerCase().includes(q))
  );
  const filtered = searched.filter((p) => mode === 'all' || p.paymentMode === mode);
  const total = filtered.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Finance · money in"
        title="Payments"
        description={`${formatCompact(payments.reduce((s, p) => s + p.amount, 0))} received across ${payments.length} payments`}
        actions={
          canEdit && (
            <Button variant="primary" icon={Plus} onClick={onOpenRecordPayment} kbd="P">
              Record payment
            </Button>
          )
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SegmentedTabs
          value={mode}
          onChange={setMode}
          items={[
            { id: 'all', label: 'All', count: searched.length },
            ...MODES.map((m) => ({ id: m, label: shortMode(m), count: searched.filter((p) => p.paymentMode === m).length })).filter((m) => m.count > 0),
          ]}
        />
        <div className="flex-1" />
        <SearchInput
          placeholder="Student, reference or receipt no."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          containerClassName="lg:w-72"
        />
      </div>

      <Card className="overflow-hidden">
        <ul className="md:hidden">
          {filtered.map((p) => (
            <li key={p.id}>
              <button onClick={() => onSelectReceipt(p.receiptId)} className="w-full flex items-center gap-3 px-4 py-3 border-b border-zinc-100 text-left active:bg-zinc-50">
                <Avatar name={p.studentName} sport={sportOf.get(p.studentId)} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[13px] font-medium text-zinc-900 truncate">{p.studentName}</span>
                    <span className="num text-[13px] font-medium text-zinc-900 shrink-0">{formatCurrency(p.amount)}</span>
                  </span>
                  <span className="block text-xs text-zinc-500 truncate mt-0.5">
                    {formatDate(p.paymentDate)} · {shortMode(p.paymentMode)} · {p.receiptNumber}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li>
              <EmptyState icon={CreditCard} title="No payments found" />
            </li>
          )}
        </ul>
        <div className="hidden md:block overflow-x-auto">
          <table className={tableClass}>
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Student</th>
                <th className={thClass}>For</th>
                <th className={thClass}>Method</th>
                <th className={cx(thClass, 'hidden xl:table-cell')}>Invoice</th>
                <th className={thClass}>Status</th>
                <th className={cx(thClass, 'hidden xl:table-cell')}>Recorded by</th>
                <th className={cx(thClass, 'text-right')}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState icon={CreditCard} title="No payments found" />
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className={cx(trClass, trClickable)} onClick={() => onSelectReceipt(p.receiptId)}>
                    <td className={cx(tdClass, 'whitespace-nowrap text-zinc-600')}>{formatDate(p.paymentDate)}</td>
                    <td className={tdClass}>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.studentName} sport={sportOf.get(p.studentId)} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-900 truncate">{p.studentName}</p>
                          <p className="font-mono text-[11px] text-zinc-500">{p.receiptNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className={cx(tdClass, 'max-w-[220px]')}>
                      <p className="text-zinc-700 truncate">{p.installmentName || 'General payment'}</p>
                      <p className="text-xs text-zinc-500 truncate">{p.programName}</p>
                    </td>
                    <td className={cx(tdClass, 'whitespace-nowrap')}>
                      <p className="text-zinc-700">{shortMode(p.paymentMode)}</p>
                      <p className="font-mono text-[11px] text-zinc-500 truncate max-w-[160px]">{p.transactionReference}</p>
                    </td>
                    <td className={cx(tdClass, 'hidden xl:table-cell whitespace-nowrap')}>
                      {invoiceFor.get(p.paymentId) ? <span className="font-mono text-xs text-zinc-700">{invoiceFor.get(p.paymentId)}</span> : <span className="text-xs text-zinc-500">Not invoiced yet</span>}
                    </td>
                    <td className={tdClass}>
                      <StatusBadge status="Paid" label="Received" />
                    </td>
                    <td className={cx(tdClass, 'hidden xl:table-cell text-zinc-600 whitespace-nowrap')}>{p.createdByName}</td>
                    <td className={cx(tdClass, 'text-right num text-[14px] font-bold text-zinc-900 whitespace-nowrap')}>
                      {formatCurrency(p.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-5 h-11 border-t border-zinc-100 text-[13px] text-zinc-500">
          <span>
            <span className="num text-zinc-900 font-medium">{filtered.length}</span> payments
          </span>
          <span>
            Total <span className="num text-zinc-900 font-medium">{formatCurrency(total)}</span>
          </span>
        </div>
      </Card>
    </div>
  );
};
