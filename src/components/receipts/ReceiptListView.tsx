import React, { useState } from 'react';
import { Plus, Receipt } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  SearchInput,
  cx,
  tableClass,
  tdClass,
  thClass,
  theadClass,
  trClass,
  trClickable,
} from '../ui';
import { formatCurrency, formatDate, shortMode } from '../../utils/formatters';

interface ReceiptListViewProps {
  onSelectReceipt: (receiptId: string) => void;
  onOpenRecordPayment: () => void;
}

export const ReceiptListView: React.FC<ReceiptListViewProps> = ({ onSelectReceipt, onOpenRecordPayment }) => {
  const { receipts } = useApp();
  const { canEdit } = useAuth();
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();
  const filtered = receipts.filter(
    (r) =>
      !q ||
      [r.receiptNumber, r.studentName, r.parentName, r.transactionReference, r.programName].some((f) => f?.toLowerCase().includes(q))
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Finance · proof of payment"
        title="Receipts"
        description="Official fee receipts, one for every payment recorded."
        actions={
          canEdit && (
            <Button variant="primary" icon={Plus} onClick={onOpenRecordPayment} kbd="P">
              Record payment
            </Button>
          )
        }
      />

      <div className="flex justify-end">
        <SearchInput
          placeholder="Receipt no., student or reference"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          containerClassName="w-full lg:w-72"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>Receipt</th>
                <th className={thClass}>Issued to</th>
                <th className={thClass}>For</th>
                <th className={thClass}>Method</th>
                <th className={cx(thClass, 'text-right')}>Amount</th>
                <th className={cx(thClass, 'text-right')}>Balance after</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState icon={Receipt} title="No receipts found" />
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className={cx(trClass, trClickable)} onClick={() => onSelectReceipt(r.id)}>
                    <td className={cx(tdClass, 'whitespace-nowrap')}>
                      <p className="font-mono text-[13px] text-zinc-900">{r.receiptNumber}</p>
                      <p className="text-xs text-zinc-500">{formatDate(r.paymentDate)}</p>
                    </td>
                    <td className={tdClass}>
                      <p className="font-medium text-zinc-900">{r.studentName}</p>
                      <p className="text-xs text-zinc-500">Parent: {r.parentName}</p>
                    </td>
                    <td className={cx(tdClass, 'max-w-[240px]')}>
                      <p className="text-zinc-700 truncate">{r.installmentName}</p>
                      <p className="text-xs text-zinc-500 truncate">{r.programName}</p>
                    </td>
                    <td className={cx(tdClass, 'text-zinc-600 whitespace-nowrap')}>{shortMode(r.paymentMode)}</td>
                    <td className={cx(tdClass, 'text-right num text-[14px] font-bold text-zinc-900 whitespace-nowrap')}>
                      {formatCurrency(r.amountPaid)}
                    </td>
                    <td className={cx(tdClass, 'text-right num whitespace-nowrap', r.remainingAmount > 0 ? 'text-zinc-600' : 'text-emerald-700')}>
                      {r.remainingAmount > 0 ? formatCurrency(r.remainingAmount) : 'Settled'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
