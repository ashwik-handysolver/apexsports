import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  CreditCard,
  FileText,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Receipt,
  Circle,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';
import { SendMessageDialog } from '../common/SendMessageDialog';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { StatusBadge } from '../common/StatusBadge';
import {
  ActionMenu,
  AgeBadge,
  Avatar,
  Badge,
  SportBanner,
  SportTag,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Progress,
  UnderlineTabs,
  cx,
  tableClass,
  tdClass,
  thClass,
  theadClass,
  trClass,
  trClickable,
} from '../ui';
import { formatCurrency, formatDate, formatDateTime, relativeDue, shortMode } from '../../utils/formatters';
import { ageOn, sportMeta } from '../../utils/sports';

interface StudentDetailViewProps {
  studentId: string;
  onBack: () => void;
  onOpenRecordPayment: (studentId: string) => void;
  onOpenGenerateInvoice: (studentId: string) => void;
  onSelectReceipt: (receiptId: string) => void;
  onSelectInvoice: (invoiceId: string) => void;
}

const Property: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[110px_1fr] gap-3 py-2 text-[13px] border-b border-zinc-200 last:border-0">
    <dt className="text-zinc-500">{label}</dt>
    <dd className="text-zinc-900 min-w-0 break-words">{children || <span className="text-zinc-500">-</span>}</dd>
  </div>
);

export const StudentDetailView: React.FC<StudentDetailViewProps> = ({
  studentId,
  onBack,
  onOpenRecordPayment,
  onOpenGenerateInvoice,
  onSelectReceipt,
  onSelectInvoice,
}) => {
  const { students, payments, invoices, reminders, programs, addToast } = useApp();
  const { canEdit } = useAuth();
  const [tab, setTab] = useState<'payments' | 'invoices' | 'reminders'>('payments');
  // Reminders being sent through the template popup, oldest due first
  const [compose, setCompose] = useState<{ ids: string[]; index: number; channel: 'whatsapp' | 'email' } | null>(null);

  const student = students.find((s) => s.id === studentId || s.studentId === studentId);

  if (!student) {
    return (
      <Card>
        <EmptyState
          title="Student not found"
          action={
            <Button icon={ArrowLeft} onClick={onBack}>
              Back to students
            </Button>
          }
        />
      </Card>
    );
  }

  const program = programs.find((p) => p.id === student.programId);
  const studentPayments = payments.filter((p) => p.studentId === student.id);
  const studentInvoices = invoices.filter((i) => i.studentId === student.id);
  const studentReminders = reminders.filter((r) => r.studentId === student.id);
  const installments = dbStore.getInstallments(student.id);

  const totalPaid = studentPayments.reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, student.totalProgramFee - totalPaid);
  const pct = student.totalProgramFee > 0 ? Math.round((totalPaid / student.totalProgramFee) * 100) : 0;
  const overdue = studentReminders.filter((r) => r.status === 'Overdue' || r.status === 'Due Today');
  const overdueAmount = overdue.reduce((sum, r) => sum + r.amountDue, 0);

  // Opens the template popup for each due instalment in turn (most overdue first)
  const remind = (channel: 'whatsapp' | 'email') =>
    setCompose({ ids: [...overdue].sort((a, b) => b.daysRemainingOrOverdue - a.daysRemainingOrOverdue).map((r) => r.id), index: 0, channel });

  const sport = sportMeta(student.sport);
  const age = ageOn(student.dateOfBirth);

  const remindMenu = (trigger: React.ReactNode) => (
    <ActionMenu
      label="Send reminder"
      align="right"
      trigger={trigger}
      items={[
        { label: 'WhatsApp', icon: MessageCircle, onSelect: () => remind('whatsapp') },
        { label: 'Email', icon: Mail, onSelect: () => remind('email') },
      ]}
    />
  );

  const nextReminder = () =>
    setCompose((c) => (c && c.index + 1 < c.ids.length ? { ...c, index: c.index + 1 } : null));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <button onClick={onBack} className="inline-flex items-center gap-1.5 eyebrow text-zinc-500 hover:text-zinc-900 mb-4">
          <ArrowLeft className="w-3.5 h-3.5" /> Squad register
        </button>
        {/* Athlete profile: kit plate, name, sport and age group over the sport's own ground */}
        <section className="relative overflow-hidden bg-forest-900 text-white -mx-4 sm:mx-0 sm:rounded-xl">
          <SportBanner sport={sport} scrim="none" width={1200} className="absolute inset-y-0 right-0 w-full md:w-[58%]" />
          <div
            className="absolute inset-0 bg-[linear-gradient(0deg,var(--color-forest-900)_45%,rgb(11_43_30/0.82))] md:bg-[linear-gradient(90deg,var(--color-forest-900)_50%,rgb(11_43_30/0.85)_62%,rgb(11_43_30/0.4)_85%,rgb(11_43_30/0.3))]"
            aria-hidden
          />
          <div className="relative flex flex-col lg:flex-row lg:items-end gap-6 px-5 py-7 sm:p-8">
            <Avatar name={student.fullName} sport={student.sport} size="xl" className="ring-2 ring-white/15" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <SportTag sport={sport} variant="solid" />
                <AgeBadge dob={student.dateOfBirth} onDark />
                {balance === 0 ? <Badge tone="green">Paid in full</Badge> : overdueAmount > 0 ? <Badge tone="red">Overdue</Badge> : <StatusBadge status={student.status} />}
              </div>
              <h1 className="display mt-3 text-[40px] sm:text-[54px] text-white">{student.fullName}</h1>
              <p className="mt-2 text-[13px] text-white/75 truncate">
                <span className="font-mono text-white/90">{student.studentId}</span> · {student.programName}
              </p>
              <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
                {[
                  { k: 'Age', v: age !== null ? `${age} yrs` : '—' },
                  { k: 'Born', v: formatDate(student.dateOfBirth) },
                  { k: 'Gender', v: student.gender },
                  { k: 'Home', v: student.city },
                  { k: 'Enrolled', v: formatDate(student.enrollmentDate) },
                ].map((f) => (
                  <div key={f.k}>
                    <dt className="eyebrow text-[10px] text-white/55">{f.k}</dt>
                    <dd className="mt-0.5 font-semibold text-white">{f.v || '—'}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                {overdue.length > 0 && remindMenu(<Button variant="onDark" icon={MessageCircle} iconRight={ChevronDown}>Send reminder</Button>)}
                {studentInvoices.length === 0 && (
                  <Button variant="onDark" icon={FileText} onClick={() => onOpenGenerateInvoice(student.id)}>
                    Final invoice
                  </Button>
                )}
                {balance > 0 && (
                  <Button variant="lime" icon={CreditCard} onClick={() => onOpenRecordPayment(student.id)}>
                    Record payment
                  </Button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6 min-w-0">
          {/* Balance */}
          <Card className="p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow text-zinc-500">Balance due</p>
                <p className={cx('score text-[52px] mt-2', balance === 0 ? 'text-emerald-700' : 'text-zinc-900')}>
                  {formatCurrency(balance)}
                </p>
              </div>
              {overdueAmount > 0 && (
                <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-red-50 text-red-700 text-[13px] ring-1 ring-inset ring-red-100">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span className="num font-medium">{formatCurrency(overdueAmount)}</span> overdue
                </div>
              )}
            </div>
            <Progress value={pct} tone={pct >= 100 ? 'green' : 'accent'} className="mt-5 h-1.5" />
            <div className="mt-4 grid grid-cols-3 gap-4 text-[13px]">
              <div>
                <p className="text-zinc-500">Programme fee</p>
                <p className="num font-medium text-zinc-900 mt-0.5">{formatCurrency(student.totalProgramFee)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Paid · {pct}%</p>
                <p className="num font-medium text-emerald-700 mt-0.5">{formatCurrency(totalPaid)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Plan</p>
                <p className="font-medium text-zinc-900 mt-0.5 truncate">{student.paymentPlan}</p>
              </div>
            </div>
          </Card>

          {/* Installment timeline */}
          <Card className="overflow-hidden">
            <CardHeader
              title="Payment schedule"
              description={installments.length ? `${installments.length} installments · ${student.paymentPlan}` : undefined}
            />
            {installments.length === 0 && (
              <p className="px-5 pb-5 text-[13px] text-zinc-500">
                No installments scheduled. The full balance of {formatCurrency(balance)} is due as one amount.
              </p>
            )}
            <ol className="px-5 pb-2">
              {installments.map((ins, i) => {
                const pending = Math.max(0, ins.amount - (ins.paidAmount || 0));
                const done = pending === 0;
                const late = ins.status === 'Overdue';
                const today = ins.status === 'Due Today';
                const last = i === installments.length - 1;
                return (
                  <li key={ins.id} className="relative flex gap-4 pb-5">
                    {!last && <span className="absolute left-[11px] top-7 bottom-0 w-px bg-zinc-200" />}
                    <span
                      className={cx(
                        'relative z-10 mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0',
                        done
                          ? 'bg-forest-600 text-lime'
                          : late
                          ? 'bg-red-50 text-red-600 ring-1 ring-red-200'
                          : today
                          ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-100'
                          : 'bg-white text-zinc-500 ring-1 ring-zinc-300'
                      )}
                    >
                      {done ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : late || today ? <Clock className="w-3 h-3" /> : <Circle className="w-2 h-2 fill-current" />}
                    </span>
                    <div className="flex-1 min-w-0 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-zinc-900">
                          {ins.installmentName} <span className="text-zinc-500 font-normal">· {ins.percentage}%</span>
                        </p>
                        <p className={cx('text-xs mt-0.5', late ? 'text-red-700' : today ? 'text-amber-700' : 'text-zinc-500')}>
                          {formatDate(ins.dueDate)}
                          {!done && ` · ${relativeDue(ins.dueDate)}`}
                          {ins.paidAmount > 0 && !done && ` · ${formatCurrency(ins.paidAmount)} paid`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cx('num text-[13px] font-medium', done ? 'text-zinc-500 line-through decoration-zinc-300' : 'text-zinc-900')}>
                          {formatCurrency(ins.amount)}
                        </span>
                        {canEdit && !done && (
                          <Button size="xs" onClick={() => onOpenRecordPayment(student.id)}>
                            Record
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          {/* Activity */}
          <Card className="overflow-hidden">
            <div className="px-5">
              <UnderlineTabs
                value={tab}
                onChange={(id) => setTab(id as any)}
                items={[
                  { id: 'payments', label: 'Payments', count: studentPayments.length },
                  { id: 'invoices', label: 'Invoices', count: studentInvoices.length },
                  { id: 'reminders', label: 'Reminders', count: studentReminders.reduce((n, r) => n + (r.logs?.length || 0), 0) },
                ]}
              />
            </div>

            {tab === 'payments' &&
              (studentPayments.length === 0 ? (
                <EmptyState icon={Receipt} title="No payments yet" />
              ) : (
                <div className="overflow-x-auto">
                  <table className={tableClass}>
                    <thead className={theadClass}>
                      <tr>
                        <th className={thClass}>Date</th>
                        <th className={thClass}>For</th>
                        <th className={thClass}>Method</th>
                        <th className={thClass}>Receipt</th>
                        <th className={cx(thClass, 'text-right')}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentPayments.map((p) => (
                        <tr key={p.id} className={cx(trClass, trClickable)} onClick={() => onSelectReceipt(p.receiptId)}>
                          <td className={cx(tdClass, 'whitespace-nowrap text-zinc-600')}>{formatDate(p.paymentDate)}</td>
                          <td className={cx(tdClass, 'text-zinc-900 max-w-[200px] truncate')}>{p.installmentName || 'General payment'}</td>
                          <td className={cx(tdClass, 'text-zinc-600 whitespace-nowrap')}>
                            {shortMode(p.paymentMode)}
                            <span className="block font-mono text-[11px] text-zinc-500 truncate max-w-[160px]">{p.transactionReference}</span>
                          </td>
                          <td className={cx(tdClass, 'font-mono text-xs text-zinc-500 whitespace-nowrap')}>{p.receiptNumber}</td>
                          <td className={cx(tdClass, 'text-right num font-medium text-emerald-700 whitespace-nowrap')}>
                            +{formatCurrency(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

            {tab === 'invoices' && (
              <div className="p-5 space-y-3">
                {studentInvoices.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No final invoice yet"
                    className="py-8"
                    action={
                      canEdit && (
                        <Button variant="primary" icon={FileText} onClick={() => onOpenGenerateInvoice(student.id)}>
                          Generate final invoice
                        </Button>
                      )
                    }
                  />
                ) : (
                  studentInvoices.map((inv) => (
                    <button
                      key={inv.id}
                      onClick={() => onSelectInvoice(inv.id)}
                      className="w-full flex items-center gap-4 rounded-xl px-4 py-3 shadow-card hover:bg-zinc-50 text-left transition-colors"
                    >
                      <span className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-zinc-500" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-zinc-900 flex items-center gap-2">
                          <span className="font-mono">{inv.invoiceNumber}</span> <StatusBadge status={inv.status} />
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Issued {formatDate(inv.generatedDate)} · {inv.knockedOffPayments.length} payments deducted
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="num text-[13px] font-medium text-zinc-900">{formatCurrency(inv.outstandingBalance)}</p>
                        <p className="text-xs text-zinc-500">balance</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {tab === 'reminders' && (
              <div className="p-5">
                {studentReminders.every((r) => !r.logs?.length) ? (
                  <EmptyState
                    icon={MessageCircle}
                    title="No reminders sent"
                    className="py-8"
                    action={canEdit && overdue.length > 0 && remindMenu(<Button icon={MessageCircle} iconRight={ChevronDown}>Send reminder</Button>)}
                  />
                ) : (
                  <ol className="space-y-4">
                    {studentReminders
                      .flatMap((r) => (r.logs || []).map((log) => ({ log, r })))
                      .sort((a, b) => b.log.sentAt.localeCompare(a.log.sentAt))
                      .map(({ log, r }) => (
                        <li key={log.id} className="flex gap-3">
                          <span className="w-7 h-7 rounded-lg bg-zinc-100 flex items-center justify-center shrink-0">
                            {log.channel === 'Email' ? <Mail className="w-3.5 h-3.5 text-zinc-500" /> : <MessageCircle className="w-3.5 h-3.5 text-zinc-500" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] text-zinc-900">
                              <span className="font-medium">{log.channel}</span> reminder for {r.installmentName}
                              <span className="text-zinc-500"> · {formatDateTime(log.sentAt)}</span>
                            </p>
                            <p className="text-[13px] text-zinc-600 mt-1 border-l-2 border-zinc-300 bg-zinc-50 px-3 py-2">{log.message}</p>
                          </div>
                        </li>
                      ))}
                  </ol>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="display text-[19px] text-zinc-900 mb-2">Family contact</h3>
            <dl>
              <Property label="Parent">{student.parentName}</Property>
              <Property label="Parent phone">
                <a href={`tel:${student.parentPhone}`} className="hover:underline">{student.parentPhone}</a>
              </Property>
              <Property label="Student phone">{student.phoneNumber}</Property>
              <Property label="Email">
                <a href={`mailto:${student.email}`} className="hover:underline">{student.email}</a>
              </Property>
              <Property label="Address">{[student.address, student.city, student.state].filter(Boolean).join(', ')}</Property>
            </dl>
            <div className="mt-3 flex gap-2">
              <a href={`tel:${student.parentPhone}`} className="flex-1">
                <Button icon={Phone} className="w-full">Call</Button>
              </a>
              <a href={`mailto:${student.email}`} className="flex-1">
                <Button icon={Mail} className="w-full">Email</Button>
              </a>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="display text-[19px] text-zinc-900 mb-2">Enrollment</h3>
            <dl>
              <Property label="Programme">{student.programName}</Property>
              <Property label="Sport">
                <SportTag sport={sport} />
              </Property>
              <Property label="Type">{program?.type}</Property>
              <Property label="Venue">{program?.location}</Property>
              <Property label="Dates">
                {program ? `${formatDate(program.startDate)} – ${formatDate(program.endDate)}` : null}
              </Property>
              <Property label="Enrolled">{formatDate(student.enrollmentDate)}</Property>
              <Property label="Age group">
                <AgeBadge dob={student.dateOfBirth} />
              </Property>
            </dl>
            {student.notes && (
              <div className="mt-4 border-l-[3px] border-lime bg-zinc-50 px-3 py-2.5">
                <p className="eyebrow text-[10px] text-zinc-500">Coach notes</p>
                <p className="mt-1 text-[13px] text-zinc-700">{student.notes}</p>
              </div>
            )}
          </Card>
        </div>
      </div>

      {compose && (
        <SendMessageDialog
          key={compose.ids[compose.index]}
          reminderId={compose.ids[compose.index]}
          channel={compose.channel}
          onClose={() => setCompose(null)}
          queue={compose.ids.length > 1 ? { position: compose.index + 1, total: compose.ids.length, onNext: nextReminder } : undefined}
        />
      )}
    </div>
  );
};
