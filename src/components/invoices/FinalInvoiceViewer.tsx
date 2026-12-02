import React from 'react';
import { useApp } from '../../context/AppContext';
import { DocumentViewer, SignatureBlock } from '../common/DocumentViewer';
import { ApexMark } from '../common/Sidebar';
import { StatusBadge } from '../common/StatusBadge';
import { formatCurrency, formatDate, numberToWordsINR, shortMode } from '../../utils/formatters';

interface FinalInvoiceViewerProps {
  invoiceId: string | null;
  onClose: () => void;
}

export const FinalInvoiceViewer: React.FC<FinalInvoiceViewerProps> = ({ invoiceId, onClose }) => {
  const { invoices, students, settings } = useApp();
  if (!invoiceId) return null;

  const inv = invoices.find((x) => x.id === invoiceId || x.invoiceNumber === invoiceId);
  if (!inv) return null;

  const student = students.find((s) => s.id === inv.studentId);
  const settled = inv.outstandingBalance <= 0;
  const status = inv.status === 'Generated' ? 'Open' : inv.status;

  return (
    <DocumentViewer
      title={inv.invoiceNumber}
      badge={<StatusBadge status={status} />}
      onClose={onClose}
      whatsapp={{
        phone: inv.parentPhone || inv.studentPhone,
        text: `Hi ${inv.parentName}, here is the final invoice ${inv.invoiceNumber} for ${inv.studentName} (${inv.programName}). Balance due: ${formatCurrency(inv.outstandingBalance)} by ${formatDate(inv.dueDate)}. UPI: ${settings.upiId}. ${settings.orgName}`,
      }}
    >
      {/* Brand stripe */}
      <div className="-mx-6 -mt-8 sm:-mx-12 sm:-mt-12 mb-8 flex flex-col" aria-hidden>
        <span className="h-2 bg-[#0b2b1e]" />
        <span className="h-1 bg-[#c8f04c]" />
      </div>

      {/* Letterhead and title */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
        <div className="flex items-start gap-3">
          <ApexMark className="w-11 h-11" />
          <div className="text-xs text-zinc-500 leading-relaxed">
            <p className="text-[15px] font-semibold text-zinc-900">{settings.orgName}</p>
            <p>{settings.legalEntityName}</p>
            <p>
              {settings.addressLine1}, {settings.city} {settings.pincode}
            </p>
            <p>
              GSTIN {settings.gstin} · PAN {settings.pan} · {settings.phone}
            </p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="display text-[34px] text-zinc-900">Invoice</p>
          <p className="font-mono text-[13px] text-zinc-500 mt-1">{inv.invoiceNumber}</p>
          <span
            className={`mt-3 inline-block -rotate-3 rounded-md border-2 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] ${
              settled ? 'border-emerald-600 text-emerald-700' : 'border-red-500 text-red-700'
            }`}
          >
            {settled ? 'Paid in full' : 'Balance due'}
          </span>
        </div>
      </div>

      {/* Reference strip */}
      <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-px rounded-xl bg-zinc-200 overflow-hidden ring-1 ring-zinc-200 text-[13px]">
        {(
          [
            ['Invoice no.', <span className="font-mono">{inv.invoiceNumber}</span>],
            ['Issued', formatDate(inv.generatedDate)],
            ['Due by', formatDate(inv.dueDate)],
            ['Student ID', <span className="font-mono">{student?.studentId || '-'}</span>],
          ] as [string, React.ReactNode][]
        ).map(([k, v]) => (
          <div key={k} className="bg-zinc-50 px-4 py-3">
            <dt className="text-xs text-zinc-500">{k}</dt>
            <dd className="mt-0.5 font-medium text-zinc-900">{v}</dd>
          </div>
        ))}
      </dl>

      {/* Parties */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
        <div className="rounded-xl ring-1 ring-inset ring-zinc-200 px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500 mb-2">Bill to</p>
          <p className="text-[15px] font-semibold text-zinc-900">{inv.parentName}</p>
          <p className="text-zinc-700">for {inv.studentName}</p>
          <p className="text-zinc-500 mt-1.5">{inv.studentAddress}</p>
          <p className="text-zinc-500">
            {inv.parentPhone} · {inv.studentEmail}
          </p>
        </div>
        <div className="rounded-xl ring-1 ring-inset ring-zinc-200 px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500 mb-2">Programme</p>
          <p className="text-[15px] font-semibold text-zinc-900">{inv.programName}</p>
          <p className="text-zinc-700">{inv.programType}</p>
          <p className="text-zinc-500 mt-1.5">{inv.programLocation}</p>
          <p className="text-zinc-500">{inv.programDates}</p>
        </div>
      </div>

      {/* Line items */}
      <table className="mt-8 w-full text-[13px]">
        <thead>
          <tr className="bg-zinc-900 text-white text-xs">
            <th className="text-left font-semibold px-4 py-2.5 rounded-l-lg">Description</th>
            <th className="text-left font-semibold px-4 py-2.5 hidden sm:table-cell">Reference</th>
            <th className="text-right font-semibold px-4 py-2.5 rounded-r-lg">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-zinc-200">
            <td className="px-4 py-3.5">
              <p className="font-medium text-zinc-900">Programme fee</p>
              <p className="text-xs text-zinc-500">{inv.programName}</p>
            </td>
            <td className="px-4 py-3.5 text-zinc-500 hidden sm:table-cell">{student?.paymentPlan || ''}</td>
            <td className="px-4 py-3.5 text-right num text-zinc-900">{formatCurrency(inv.totalFee)}</td>
          </tr>
          {inv.knockedOffPayments.map((p, i) => (
            <tr key={p.paymentId} className={`border-b border-zinc-100 ${i % 2 ? 'bg-zinc-50' : ''}`}>
              <td className="px-4 py-3">
                <p className="text-zinc-700">Payment received, {formatDate(p.date)}</p>
                <p className="text-xs text-zinc-500">{shortMode(p.mode)}</p>
              </td>
              <td className="px-4 py-3 hidden sm:table-cell">
                <span className="font-mono text-xs text-zinc-500">
                  {p.receiptNumber} · {p.reference}
                </span>
              </td>
              <td className="px-4 py-3 text-right num text-emerald-700">−{formatCurrency(p.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
        <p className="text-xs text-zinc-500 sm:max-w-[280px] sm:pt-2">
          {settled ? 'Thank you. This invoice is fully paid.' : <>Amount in words: {numberToWordsINR(Math.round(inv.outstandingBalance))}</>}
        </p>
        <div className="w-full sm:w-80 text-[13px]">
          <div className="flex justify-between py-1.5">
            <span className="text-zinc-500">Subtotal</span>
            <span className="num text-zinc-900">{formatCurrency(inv.totalFee)}</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-zinc-500">Payments received ({inv.knockedOffPayments.length})</span>
            <span className="num text-emerald-700">−{formatCurrency(inv.paidAmount)}</span>
          </div>
          <div className={`mt-2 flex items-baseline justify-between rounded-md px-4 py-3.5 ${settled ? 'bg-emerald-50' : 'bg-[#0b2b1e] text-white'}`}>
            <span className="text-[13px] font-semibold">{settled ? 'Balance' : 'Amount due'}</span>
            <span className={`score text-[28px] ${settled ? 'text-emerald-700' : 'text-white'}`}>{formatCurrency(inv.outstandingBalance)}</span>
          </div>
          {!settled && <p className="mt-1.5 text-right text-xs text-zinc-500">Please pay by {formatDate(inv.dueDate)}</p>}
        </div>
      </div>

      {/* Payment details and signature */}
      <div className="mt-10 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-8 items-end">
        {!settled ? (
          <div className="rounded-xl bg-zinc-50 ring-1 ring-inset ring-zinc-200 px-5 py-4 text-[13px]">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500 mb-2">How to pay</p>
            <p>
              <span className="text-zinc-500">UPI </span>
              <span className="font-mono font-semibold text-zinc-900">{settings.upiId}</span>
            </p>
            <p className="mt-1">
              <span className="text-zinc-500">Bank </span>
              <span className="text-zinc-900">{settings.bankName}</span>
              <span className="text-zinc-500"> · A/c </span>
              <span className="font-mono text-zinc-900">{settings.accountNumber}</span>
            </p>
            <p className="mt-1">
              <span className="text-zinc-500">IFSC </span>
              <span className="font-mono text-zinc-900">{settings.ifscCode}</span>
              <span className="text-zinc-500"> · {settings.accountHolderName}</span>
            </p>
            <p className="mt-2 text-xs text-zinc-500">Please quote {inv.invoiceNumber} in the payment reference.</p>
          </div>
        ) : (
          <div />
        )}
        <SignatureBlock settings={settings} note={`For ${settings.legalEntityName}`} />
      </div>

      {inv.notes && <p className="mt-8 text-[13px] text-zinc-600">{inv.notes}</p>}

      <div className="mt-10 pt-5 border-t border-zinc-200 text-center text-xs text-zinc-500">
        <p>{settings.invoiceFooterNote}</p>
        <p className="mt-1">
          {settings.website} · {settings.email} · {settings.phone}
        </p>
      </div>
    </DocumentViewer>
  );
};
