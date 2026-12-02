import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { Modal } from '../common/Modal';
import { StudentPicker } from '../common/StudentPicker';
import { useApp } from '../../context/AppContext';
import { dbStore } from '../../services/dbStore';
import { Button, Field, Input, Textarea, cx } from '../ui';
import { formatCurrency, formatDate, shortMode } from '../../utils/formatters';

interface GenerateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedStudentId?: string | null;
  onInvoiceSuccess: (invoiceId: string) => void;
}

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
};

export const GenerateInvoiceModal: React.FC<GenerateInvoiceModalProps> = ({ isOpen, onClose, preselectedStudentId, onInvoiceSuccess }) => {
  const { students, programs, payments, invoices, addToast, refreshData, setSelectedInvoiceId } = useApp();

  const [studentId, setStudentId] = useState('');
  const [dueDate, setDueDate] = useState(inDays(7));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNotes('');
    setDueDate(inDays(7));
    setError(null);
    if (preselectedStudentId) setStudentId(preselectedStudentId);
    else {
      const uninvoiced = students.find((s) => !invoices.some((i) => i.studentId === s.id));
      setStudentId(uninvoiced?.id || students[0]?.id || '');
    }
  }, [isOpen, preselectedStudentId]);

  const student = students.find((s) => s.id === studentId);
  const program = student ? programs.find((p) => p.id === student.programId) : null;
  const existing = invoices.find((i) => i.studentId === studentId);
  const studentPayments = student ? payments.filter((p) => p.studentId === student.id) : [];
  const paid = studentPayments.reduce((s, p) => s + p.amount, 0);
  const balance = student ? Math.max(0, student.totalProgramFee - paid) : 0;
  const programOngoing = program && program.status !== 'Completed';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return setError('Choose a student.');
    if (existing) return setError(`${existing.invoiceNumber} has already been issued for this student.`);
    try {
      const invoice = dbStore.generateFinalInvoice({ studentId: student.id, dueDate, notes: notes.trim() });
      addToast('success', `Invoice ${invoice.invoiceNumber} issued`, `${invoice.knockedOffPayments.length} earlier payments deducted.`);
      refreshData();
      onClose();
      onInvoiceSuccess(invoice.id);
    } catch (err: any) {
      setError(err.message || 'Could not generate the invoice.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Final invoice"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="invoice-form" disabled={!!existing}>
            Issue invoice
          </Button>
        </>
      }
    >
      <form id="invoice-form" onSubmit={handleSubmit} className="space-y-5">
        <Field label="Student">
          <StudentPicker value={studentId} onChange={setStudentId} />
        </Field>

        {existing ? (
          <div className="rounded-xl bg-zinc-50 px-4 py-3 text-[13px] text-zinc-600 flex items-center justify-between gap-3">
            <span>
              Already invoiced as <span className="font-mono text-zinc-900">{existing.invoiceNumber}</span>.
            </span>
            <Button
              size="xs"
              onClick={() => {
                onClose();
                setSelectedInvoiceId(existing.id);
              }}
            >
              Open
            </Button>
          </div>
        ) : (
          student && (
            <>
              {programOngoing && (
                <div className="rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
                  {program?.name} is still <span className="font-medium">{program?.status.toLowerCase()}</span>. Final invoices are usually issued after the program ends.
                </div>
              )}

              {/* Live preview of the invoice maths */}
              <div className="rounded-xl shadow-card overflow-hidden">
                <div className="px-4 py-3 flex justify-between text-[13px]">
                  <span className="text-zinc-600">Program fee</span>
                  <span className="num text-zinc-900">{formatCurrency(student.totalProgramFee)}</span>
                </div>
                {studentPayments.map((p) => (
                  <div key={p.id} className="px-4 py-2 flex justify-between text-[13px] border-t border-zinc-100">
                    <span className="text-zinc-500">
                      Less: {formatDate(p.paymentDate)} · {shortMode(p.paymentMode)} <span className="font-mono text-xs text-zinc-500">{p.receiptNumber}</span>
                    </span>
                    <span className="num text-emerald-700">−{formatCurrency(p.amount)}</span>
                  </div>
                ))}
                <div className="px-4 py-3 flex justify-between items-baseline border-t border-zinc-200 bg-zinc-50">
                  <span className="text-[13px] font-medium text-zinc-900">Balance due</span>
                  <span className={cx('num text-lg font-semibold', balance > 0 ? 'text-zinc-900' : 'text-emerald-700')}>{formatCurrency(balance)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Payment due by">
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </Field>
                <div className="flex items-end gap-1.5 pb-0.5">
                  {[7, 15, 30].map((n) => (
                    <button
                      type="button"
                      key={n}
                      onClick={() => setDueDate(inDays(n))}
                      className={cx('h-8 px-2.5 rounded-lg text-xs', dueDate === inDays(n) ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200')}
                    >
                      {n} days
                    </button>
                  ))}
                </div>
              </div>

              <Field label="Note on invoice">
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Thank you for training with us." />
              </Field>
            </>
          )
        )}

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>}
      </form>
    </Modal>
  );
};
