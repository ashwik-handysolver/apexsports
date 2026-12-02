import React, { useEffect, useState } from 'react';
import { Banknote, Building2, ChevronDown, CreditCard, MoreHorizontal, QrCode } from 'lucide-react';
import { Modal } from '../common/Modal';
import { StudentPicker } from '../common/StudentPicker';
import { useApp } from '../../context/AppContext';
import { dbStore } from '../../services/dbStore';
import { PaymentMode } from '../../types';
import { Button, Field, Input, cx, inputClass } from '../ui';
import { formatCurrency, formatDate, relativeDue, todayISO } from '../../utils/formatters';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedStudentId?: string | null;
  onPaymentSuccess: (receiptId: string) => void;
}

const METHODS: { mode: PaymentMode; label: string; icon: React.ElementType; refLabel: string; refPlaceholder: string }[] = [
  { mode: 'Bank Transfer / NEFT / RTGS / IMPS', label: 'Bank transfer', icon: Building2, refLabel: 'UTR number', refPlaceholder: 'HDFCN26224190821' },
  { mode: 'QR Code', label: 'UPI', icon: QrCode, refLabel: 'UPI reference', refPlaceholder: '4210 9876 5432' },
  { mode: 'Razorpay', label: 'Razorpay', icon: CreditCard, refLabel: 'Payment ID', refPlaceholder: 'pay_QR2984920' },
  { mode: 'Cash', label: 'Cash', icon: Banknote, refLabel: 'Cash slip number', refPlaceholder: 'CASH-0142' },
  { mode: 'Other', label: 'Other', icon: MoreHorizontal, refLabel: 'Cheque / reference no.', refPlaceholder: 'CHQ 004512' },
];

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({ isOpen, onClose, preselectedStudentId, onPaymentSuccess }) => {
  const { students, payments, addToast, refreshData } = useApp();

  const [studentId, setStudentId] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Bank Transfer / NEFT / RTGS / IMPS');
  const [reference, setReference] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [installmentId, setInstallmentId] = useState<string>('auto');
  const [remarks, setRemarks] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const balanceOf = (id: string) => {
    const s = students.find((x) => x.id === id);
    if (!s) return 0;
    const paid = payments.filter((p) => p.studentId === id).reduce((sum, p) => sum + p.amount, 0);
    return Math.max(0, s.totalProgramFee - paid);
  };

  // Reset the form each time the panel opens
  useEffect(() => {
    if (!isOpen) return;
    setReference('');
    setRemarks('');
    setBankDetails('');
    setPaymentDate(todayISO());
    setShowMore(false);
    setError(null);
    if (preselectedStudentId) {
      setStudentId(preselectedStudentId);
    } else {
      const first = students.find((s) => balanceOf(s.id) > 0);
      setStudentId(first ? first.id : students[0]?.id || '');
    }
  }, [isOpen, preselectedStudentId]);

  const student = students.find((s) => s.id === studentId);
  const balance = balanceOf(studentId);
  const installments = studentId ? dbStore.getInstallments(studentId) : [];
  const pendingInstallments = installments.filter((i) => i.amount - (i.paidAmount || 0) > 0);

  // Default to the next unpaid installment when the student changes
  useEffect(() => {
    if (!student) return;
    const next = pendingInstallments[0];
    if (next) {
      setInstallmentId(next.id);
      setAmount(next.amount - (next.paidAmount || 0));
    } else {
      setInstallmentId('auto');
      setAmount(balance);
    }
    setError(null);
  }, [studentId, isOpen]);

  const pickInstallment = (id: string) => {
    setInstallmentId(id);
    if (id === 'auto') return setAmount(balance);
    const ins = installments.find((i) => i.id === id);
    if (ins) setAmount(Math.max(0, ins.amount - (ins.paidAmount || 0)));
  };

  const method = METHODS.find((m) => m.mode === paymentMode)!;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return setError('Choose a student.');
    if (!amount || amount <= 0) return setError('Enter an amount greater than zero.');
    if (amount > balance) return setError(`Amount can't be more than the balance of ${formatCurrency(balance)}.`);
    if (!reference.trim()) return setError(`Enter the ${method.refLabel.toLowerCase()} so this payment can be traced.`);

    try {
      const { receipt } = dbStore.recordPayment({
        studentId,
        amount,
        paymentDate,
        paymentMode,
        transactionReference: reference.trim(),
        bankDetails: bankDetails.trim(),
        remarks: remarks.trim(),
        installmentId: installmentId === 'auto' ? undefined : installmentId,
      });
      addToast('success', `${formatCurrency(amount)} recorded`, `Receipt ${receipt.receiptNumber} issued to ${student?.fullName}.`);
      refreshData();
      onClose();
      onPaymentSuccess(receipt.id);
    } catch (err: any) {
      setError(err.message || 'Something went wrong.');
    }
  };

  const after = Math.max(0, balance - (amount || 0));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record payment"
      maxWidth="2xl"
      footer={
        <>
          <div className="mr-auto text-[13px] text-zinc-500">
            Balance after <span className="num font-medium text-zinc-900">{formatCurrency(after)}</span>
          </div>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="record-payment-form" disabled={balance <= 0}>
            Record {amount > 0 ? formatCurrency(amount) : 'payment'}
          </Button>
        </>
      }
    >
      <form id="record-payment-form" onSubmit={handleSubmit} className="space-y-6">
        <Field label="Student">
          <StudentPicker value={studentId} onChange={setStudentId} />
          {student && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 px-1">
              <span>
                Fee <span className="num text-zinc-900">{formatCurrency(student.totalProgramFee)}</span>
              </span>
              <span>
                Paid <span className="num text-zinc-900">{formatCurrency(student.totalProgramFee - balance)}</span>
              </span>
              <span>
                Balance <span className={cx('num font-medium', balance > 0 ? 'text-zinc-900' : 'text-emerald-600')}>{formatCurrency(balance)}</span>
              </span>
            </div>
          )}
        </Field>

        {balance <= 0 && student ? (
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
            {student.fullName} has paid in full. Nothing left to record.
          </div>
        ) : (
          <>
            {pendingInstallments.length > 0 && (
              <div>
                <p className="text-[13px] font-medium text-zinc-700 mb-1.5">Apply to</p>
                <div className="space-y-1.5">
                  {pendingInstallments.map((ins) => {
                    const left = ins.amount - (ins.paidAmount || 0);
                    const sel = installmentId === ins.id;
                    const late = ins.status === 'Overdue';
                    return (
                      <button
                        type="button"
                        key={ins.id}
                        onClick={() => pickInstallment(ins.id)}
                        className={cx(
                          'w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-shadow',
                          sel ? 'bg-white shadow-[0_0_0_1.5px_var(--color-zinc-900)]' : 'bg-white shadow-card hover:bg-zinc-50'
                        )}
                      >
                        <span className={cx('w-4 h-4 rounded-full border flex items-center justify-center shrink-0', sel ? 'border-zinc-900' : 'border-zinc-300')}>
                          {sel && <span className="w-2 h-2 rounded-full bg-zinc-900" />}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-medium text-zinc-900 truncate">{ins.installmentName}</p>
                          <p className={cx('text-xs', late ? 'text-red-600' : 'text-zinc-500')}>
                            {formatDate(ins.dueDate)} · {relativeDue(ins.dueDate)}
                          </p>
                        </div>
                        <span className="num text-[13px] font-medium text-zinc-900">{formatCurrency(left)}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => pickInstallment('auto')}
                    className={cx(
                      'w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left',
                      installmentId === 'auto' ? 'bg-white shadow-[0_0_0_1.5px_var(--color-zinc-900)]' : 'hover:bg-zinc-100/70'
                    )}
                  >
                    <span className={cx('w-4 h-4 rounded-full border flex items-center justify-center shrink-0', installmentId === 'auto' ? 'border-zinc-900' : 'border-zinc-300')}>
                      {installmentId === 'auto' && <span className="w-2 h-2 rounded-full bg-zinc-900" />}
                    </span>
                    <span className="text-[13px] text-zinc-600">Split across instalments automatically, oldest first</span>
                  </button>
                </div>
              </div>
            )}

            <Field label="Amount">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-zinc-500">₹</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={balance}
                  value={amount || ''}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className={cx(inputClass, 'num h-12 pl-8 text-xl font-semibold tracking-[-0.01em]')}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {installmentId !== 'auto' && (
                  <button type="button" onClick={() => pickInstallment(installmentId)} className="h-6 px-2 rounded-md bg-zinc-100 text-xs text-zinc-600 hover:bg-zinc-200">
                    This installment
                  </button>
                )}
                <button type="button" onClick={() => setAmount(balance)} className="h-6 px-2 rounded-md bg-zinc-100 text-xs text-zinc-600 hover:bg-zinc-200">
                  Full balance · <span className="num">{formatCurrency(balance)}</span>
                </button>
              </div>
            </Field>

            <div>
              <p className="text-[13px] font-medium text-zinc-700 mb-1.5">Paid by</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {METHODS.map((m) => {
                  const Icon = m.icon;
                  const sel = m.mode === paymentMode;
                  return (
                    <button
                      type="button"
                      key={m.mode}
                      onClick={() => setPaymentMode(m.mode)}
                      className={cx(
                        'flex flex-col items-center gap-1.5 rounded-xl py-2.5 text-xs font-medium transition-shadow',
                        sel ? 'bg-white text-zinc-900 shadow-[0_0_0_1.5px_var(--color-zinc-900)]' : 'bg-white text-zinc-500 shadow-card hover:text-zinc-900'
                      )}
                    >
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label={method.refLabel} required>
                <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder={method.refPlaceholder} className="font-mono" />
              </Field>
              <Field label="Payment date">
                <Input type="date" value={paymentDate} max={todayISO()} onChange={(e) => setPaymentDate(e.target.value)} />
              </Field>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                className="inline-flex items-center gap-1 text-[13px] text-zinc-500 hover:text-zinc-900"
              >
                <ChevronDown className={cx('w-3.5 h-3.5 transition-transform', showMore && 'rotate-180')} />
                Bank and internal notes
              </button>
              {showMore && (
                <div className="mt-3 grid grid-cols-1 gap-4">
                  <Field label="Bank / channel">
                    <Input value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} placeholder="HDFC Bank netbanking" />
                  </Field>
                  <Field label="Internal note">
                    <Input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Checked against bank statement" />
                  </Field>
                </div>
              )}
            </div>
          </>
        )}

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>}
      </form>
    </Modal>
  );
};
