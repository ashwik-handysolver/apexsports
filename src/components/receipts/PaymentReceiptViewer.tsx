import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DocumentViewer, Letterhead, SignatureBlock } from '../common/DocumentViewer';
import { Badge } from '../ui';
import { formatCurrency, formatDate, formatDateTime, numberToWordsINR, shortMode } from '../../utils/formatters';

interface PaymentReceiptViewerProps {
  receiptId: string | null;
  onClose: () => void;
}

export const PaymentReceiptViewer: React.FC<PaymentReceiptViewerProps> = ({ receiptId, onClose }) => {
  const { receipts, students, settings } = useApp();
  if (!receiptId) return null;

  const r = receipts.find((x) => x.id === receiptId || x.receiptNumber === receiptId);
  if (!r) return null;

  const student = students.find((s) => s.id === r.studentId);
  const totalPaidSoFar = r.previousPaidAmount + r.amountPaid;
  const settled = r.remainingAmount <= 0;

  return (
    <DocumentViewer
      title={r.receiptNumber}
      badge={<Badge tone="green">Paid</Badge>}
      onClose={onClose}
      whatsapp={{
        phone: student?.parentPhone || r.studentPhone,
        text: `Hi ${r.parentName}, we've received ${formatCurrency(r.amountPaid)} for ${r.studentName} (${r.installmentName}). Receipt ${r.receiptNumber}. Balance: ${formatCurrency(r.remainingAmount)}. Thank you — ${settings.orgName}`,
      }}
    >
      <Letterhead
        settings={settings}
        docType="Receipt"
        docNumber={r.receiptNumber}
        meta={[
          { label: 'Date paid', value: formatDate(r.paymentDate) },
          { label: 'Issued', value: formatDateTime(r.createdAt) },
        ]}
      />

      {/* Amount hero */}
      <div className="mt-10 rounded-md bg-zinc-50 border-l-4 border-[#0b2b1e] px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[13px] text-zinc-500">Amount received</p>
          <p className="num text-4xl font-semibold tracking-[-0.03em] text-zinc-900 mt-1">{formatCurrency(r.amountPaid)}</p>
          <p className="text-xs text-zinc-500 mt-1.5">{numberToWordsINR(Math.round(r.amountPaid))}</p>
        </div>
        <div className="inline-flex items-center gap-2 self-start sm:self-center h-8 px-3 rounded-md bg-emerald-50 text-emerald-700 text-[13px] font-medium">
          <CheckCircle2 className="w-4 h-4" /> Payment received
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-8 text-[13px]">
        <div>
          <p className="text-xs text-zinc-500 mb-2">Received from</p>
          <p className="font-medium text-zinc-900">{r.parentName}</p>
          <p className="text-zinc-600">for {r.studentName}</p>
          <p className="text-zinc-500 mt-1">{r.studentPhone}</p>
          <p className="text-zinc-500">{r.studentEmail}</p>
        </div>
        <div>
          <p className="text-xs text-zinc-500 mb-2">Payment details</p>
          <dl className="space-y-1">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Method</dt>
              <dd className="text-zinc-900">{shortMode(r.paymentMode)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Reference</dt>
              <dd className="font-mono text-xs text-zinc-900 truncate">{r.transactionReference}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Recorded by</dt>
              <dd className="text-zinc-900">{r.issuedByName}</dd>
            </div>
          </dl>
        </div>
      </div>

      <table className="mt-8 w-full text-[13px]">
        <thead>
          <tr className="border-b border-zinc-200 text-xs text-zinc-500">
            <th className="text-left font-medium pb-2">Description</th>
            <th className="text-right font-medium pb-2">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-zinc-100">
            <td className="py-3">
              <p className="text-zinc-900">{r.installmentName}</p>
              <p className="text-xs text-zinc-500">{r.programName}</p>
            </td>
            <td className="py-3 text-right num text-zinc-900">{formatCurrency(r.amountPaid)}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-4 ml-auto w-full sm:w-72 text-[13px] space-y-1.5">
        <div className="flex justify-between">
          <span className="text-zinc-500">Program fee</span>
          <span className="num text-zinc-900">{formatCurrency(r.totalProgramFee)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Paid before this</span>
          <span className="num text-zinc-900">{formatCurrency(r.previousPaidAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">This payment</span>
          <span className="num text-zinc-900">{formatCurrency(r.amountPaid)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Total paid</span>
          <span className="num text-zinc-900">{formatCurrency(totalPaidSoFar)}</span>
        </div>
        <div className="flex justify-between pt-2 mt-1 border-t border-zinc-200">
          <span className="font-medium text-zinc-900">Balance remaining</span>
          <span className={`num font-semibold ${settled ? 'text-emerald-700' : 'text-zinc-900'}`}>
            {settled ? 'Settled' : formatCurrency(r.remainingAmount)}
          </span>
        </div>
      </div>

      {r.notes && <p className="mt-8 text-[13px] text-zinc-600">{r.notes}</p>}

      <div className="mt-12 pt-6 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-end justify-between gap-6 text-xs text-zinc-500">
        <p className="max-w-sm">{settings.receiptFooterNote}</p>
        <SignatureBlock settings={settings} />
      </div>
    </DocumentViewer>
  );
};
