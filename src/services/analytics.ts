/**
 * Read-only figures derived from the store's records for the dashboard and reports.
 * Nothing here writes data or changes business rules; it only aggregates what dbStore holds.
 */
import { Installment, Invoice, Payment, PaymentMode, PaymentReceipt, PaymentReminder, Program, Student } from '../types';
import { todayISO } from '../utils/formatters';

export interface AnalyticsInput {
  students: Student[];
  programs: Program[];
  payments: Payment[];
  receipts: PaymentReceipt[];
  invoices: Invoice[];
  reminders: PaymentReminder[];
  installments: Installment[];
}

export interface AnalyticsOptions {
  programId: string; // 'all' or a programme id
  months: number; // length of the reporting period, in months, ending this month
  upcomingDays?: number; // window for "expected" payments
}

export type Priority = 'critical' | 'high' | 'medium' | 'today' | 'upcoming';

export interface QueueItem {
  reminder: PaymentReminder;
  priority: Priority;
  invoiceId?: string;
  installment?: Installment;
}

export const PAYMENT_MODES: PaymentMode[] = ['Bank Transfer / NEFT / RTGS / IMPS', 'Razorpay', 'QR Code', 'Cash', 'Other'];

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const addDays = (iso: string, days: number) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

export const priorityOf = (r: PaymentReminder): Priority => {
  if (r.status === 'Due Today') return 'today';
  if (r.status === 'Upcoming') return 'upcoming';
  if (r.daysRemainingOrOverdue >= 60) return 'critical';
  if (r.daysRemainingOrOverdue >= 30) return 'high';
  return 'medium';
};

export function buildAnalytics(input: AnalyticsInput, opts: AnalyticsOptions) {
  const today = todayISO();
  const inScope = (programId: string) => opts.programId === 'all' || programId === opts.programId;

  const students = input.students.filter((s) => inScope(s.programId));
  const payments = input.payments.filter((p) => inScope(p.programId));
  const installments = input.installments.filter((i) => inScope(i.programId));
  const reminders = input.reminders.filter((r) => inScope(r.programId));

  /* ---------- Totals ---------- */
  const paidBy = new Map<string, number>();
  input.payments.forEach((p) => paidBy.set(p.studentId, (paidBy.get(p.studentId) || 0) + p.amount));

  const billed = students.reduce((s, x) => s + x.totalProgramFee, 0);
  const collected = payments.reduce((s, p) => s + p.amount, 0);
  const outstanding = Math.max(0, billed - collected);

  const remaining = (i: Installment) => Math.max(0, i.amount - (i.paidAmount || 0));
  const unpaidIns = installments.filter((i) => remaining(i) > 0);
  const overdueIns = unpaidIns.filter((i) => i.dueDate < today);
  const todayIns = unpaidIns.filter((i) => i.dueDate === today);
  const windowEnd = addDays(today, opts.upcomingDays ?? 30);
  const upcomingIns = unpaidIns.filter((i) => i.dueDate > today && i.dueDate <= windowEnd);

  const sum = (list: Installment[]) => list.reduce((s, i) => s + remaining(i), 0);
  const overdueAmount = sum(overdueIns);
  const dueTodayAmount = sum(todayIns);
  const upcomingAmount = sum(upcomingIns);
  const notYetDue = Math.max(0, outstanding - overdueAmount - dueTodayAmount);

  const owing = students.filter((s) => s.totalProgramFee - (paidBy.get(s.id) || 0) > 0);
  const partial = owing.filter((s) => (paidBy.get(s.id) || 0) > 0);
  const unpaid = owing.filter((s) => (paidBy.get(s.id) || 0) === 0);
  const balanceOf = (s: Student) => Math.max(0, s.totalProgramFee - (paidBy.get(s.id) || 0));

  /* ---------- Reporting period and the one before it ---------- */
  const now = new Date();
  const periodStart = new Date(now.getFullYear(), now.getMonth() - (opts.months - 1), 1);
  const prevStart = new Date(periodStart.getFullYear(), periodStart.getMonth() - opts.months, 1);
  const startISO = monthKey(periodStart) + '-01';
  const prevISO = monthKey(prevStart) + '-01';
  const inPeriod = payments.filter((p) => p.paymentDate >= startISO);
  const inPrev = payments.filter((p) => p.paymentDate >= prevISO && p.paymentDate < startISO);
  const periodCollected = inPeriod.reduce((s, p) => s + p.amount, 0);
  const prevCollected = inPrev.reduce((s, p) => s + p.amount, 0);
  const change = prevCollected > 0 ? Math.round(((periodCollected - prevCollected) / prevCollected) * 100) : null;

  /* ---------- Monthly: collected against what fell due ---------- */
  const monthly: { key: string; label: string; collected: number; due: number; current: boolean }[] = [];
  for (let i = 0; i < opts.months; i++) {
    const d = new Date(periodStart.getFullYear(), periodStart.getMonth() + i, 1);
    const key = monthKey(d);
    monthly.push({
      key,
      label: d.toLocaleString('en-GB', { month: 'short' }),
      collected: payments.filter((p) => p.paymentDate.startsWith(key)).reduce((s, p) => s + p.amount, 0),
      due: installments.filter((x) => x.dueDate.startsWith(key)).reduce((s, x) => s + x.amount, 0),
      current: key === monthKey(now),
    });
  }

  /* ---------- Payment methods in the period ---------- */
  const methods = PAYMENT_MODES.map((mode) => {
    const list = inPeriod.filter((p) => p.paymentMode === mode);
    const amount = list.reduce((s, p) => s + p.amount, 0);
    return { mode, amount, count: list.length, share: periodCollected > 0 ? (amount / periodCollected) * 100 : 0 };
  }).sort((a, b) => b.amount - a.amount);

  /* ---------- Programme performance ---------- */
  const programmes = input.programs
    .filter((p) => inScope(p.id))
    .map((p) => {
      const enrolled = input.students.filter((s) => s.programId === p.id);
      const pBilled = enrolled.reduce((s, x) => s + x.totalProgramFee, 0);
      const pCollected = input.payments.filter((x) => x.programId === p.id).reduce((s, x) => s + x.amount, 0);
      const pOverdue = input.installments
        .filter((i) => i.programId === p.id && i.dueDate < today)
        .reduce((s, i) => s + remaining(i), 0);
      return {
        program: p,
        students: enrolled.length,
        billed: pBilled,
        collected: pCollected,
        outstanding: Math.max(0, pBilled - pCollected),
        overdue: pOverdue,
        rate: pBilled > 0 ? Math.round((pCollected / pBilled) * 100) : 0,
      };
    })
    .sort((a, b) => b.collected - a.collected);

  /* ---------- Follow-up queue ---------- */
  const invoiceByStudent = new Map(input.invoices.map((i) => [i.studentId, i.id]));
  const insById = new Map(input.installments.map((i) => [i.id, i]));
  const order: Record<Priority, number> = { critical: 0, high: 1, medium: 2, today: 3, upcoming: 4 };
  const queue: QueueItem[] = reminders
    .filter((r) => r.status !== 'Fully Paid' && r.amountDue > 0)
    .map((r) => ({ reminder: r, priority: priorityOf(r), invoiceId: invoiceByStudent.get(r.studentId), installment: insById.get(r.installmentId) }))
    .sort((a, b) => order[a.priority] - order[b.priority] || b.reminder.daysRemainingOrOverdue - a.reminder.daysRemainingOrOverdue);

  /* ---------- Latest payments ---------- */
  // Payments may reference a receipt by id or by receipt number (dbStore.getReceiptById accepts both)
  const receiptById = new Map<string, PaymentReceipt>();
  input.receipts.forEach((r) => {
    receiptById.set(r.id, r);
    receiptById.set(r.receiptNumber, r);
  });
  const latest = [...payments]
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || (b.createdAt || '').localeCompare(a.createdAt || ''))
    .map((p) => ({ payment: p, receipt: receiptById.get(p.receiptId) }));

  return {
    today,
    billed,
    collected,
    outstanding,
    collectionRate: billed > 0 ? Math.round((collected / billed) * 100) : 0,
    overdueAmount,
    overdueCount: overdueIns.length,
    dueTodayAmount,
    dueTodayCount: todayIns.length,
    upcomingAmount,
    upcomingCount: upcomingIns.length,
    notYetDue,
    studentsOwing: owing.length,
    totalStudents: students.length,
    partialStudents: partial.length,
    partialAmount: partial.reduce((s, x) => s + balanceOf(x), 0),
    unpaidStudents: unpaid.length,
    unpaidAmount: unpaid.reduce((s, x) => s + balanceOf(x), 0),
    period: { start: startISO, collected: periodCollected, prevCollected, change, count: inPeriod.length },
    monthly,
    methods,
    programmes,
    queue,
    latest,
  };
}

export type Analytics = ReturnType<typeof buildAnalytics>;
