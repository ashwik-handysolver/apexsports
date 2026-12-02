import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dbStore } from '../../services/dbStore';
import {
  Button,
  Card,
  CountUp,
  PageHeader,
  Progress,
  Select,
  Stat,
  UnderlineTabs,
  cx,
  tableClass,
  tdClass,
  thClass,
  theadClass,
  trClass,
} from '../ui';
import { formatCompact, formatCurrency, formatDate, shortMode } from '../../utils/formatters';

type ReportType = 'collection' | 'aging' | 'ledger';

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export const ReportsView: React.FC = () => {
  const { programs, students, payments, reminders, addToast } = useApp();
  const [type, setType] = useState<ReportType>('collection');
  const [program, setProgram] = useState('all');

  const m = dbStore.getDashboardMetrics(program);
  const scopedStudents = students.filter((s) => program === 'all' || s.programId === program);
  const scopedPayments = payments.filter((p) => program === 'all' || p.programId === program);

  const owing = scopedStudents
    .map((s) => {
      const paid = payments.filter((p) => p.studentId === s.id).reduce((sum, p) => sum + p.amount, 0);
      const overdue = reminders.filter((r) => r.studentId === s.id && r.status === 'Overdue');
      const oldest = Math.max(0, ...overdue.map((r) => r.daysRemainingOrOverdue));
      return { s, paid, balance: s.totalProgramFee - paid, oldest };
    })
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.oldest - a.oldest || b.balance - a.balance);

  const buckets = [
    { label: 'Not overdue', test: (d: number) => d === 0 },
    { label: '1–30 days', test: (d: number) => d >= 1 && d <= 30 },
    { label: '31–60 days', test: (d: number) => d > 30 && d <= 60 },
    { label: '60+ days', test: (d: number) => d > 60 },
  ].map((b) => {
    const rows = owing.filter((r) => b.test(r.oldest));
    return { ...b, count: rows.length, amount: rows.reduce((s, r) => s + r.balance, 0) };
  });

  const exportCsv = () => {
    let rows: unknown[][] = [];
    if (type === 'collection') {
      rows = [['Program', 'Type', 'Students', 'Billed', 'Collected', 'Outstanding', 'Collection %']];
      m.programCollections
        .filter((p) => program === 'all' || p.programId === program)
        .forEach((p) => rows.push([p.programName, p.type, p.studentCount, p.totalFee, p.received, p.outstanding, p.totalFee ? Math.round((p.received / p.totalFee) * 100) : 0]));
    } else if (type === 'aging') {
      rows = [['Student ID', 'Student', 'Parent', 'Phone', 'Program', 'Fee', 'Paid', 'Balance', 'Days overdue']];
      owing.forEach(({ s, paid, balance, oldest }) => rows.push([s.studentId, s.fullName, s.parentName, s.parentPhone, s.programName, s.totalProgramFee, paid, balance, oldest]));
    } else {
      rows = [['Receipt', 'Date', 'Student', 'Program', 'Method', 'Reference', 'Amount']];
      scopedPayments.forEach((p) => rows.push([p.receiptNumber, p.paymentDate, p.studentName, p.programName, p.paymentMode, p.transactionReference, p.amount]));
    }
    const blob = new Blob([rows.map((r) => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `apex-${type}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    addToast('success', 'Report exported', 'CSV downloaded.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights · season reporting"
        title="Reports"
        actions={
          <>
            <Select value={program} onChange={(e) => setProgram(e.target.value)} className="w-56">
              <option value="all">All programs</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Button icon={Printer} onClick={() => window.print()} className="no-print">
              Print
            </Button>
            <Button variant="primary" icon={Download} onClick={exportCsv}>
              Export CSV
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-zinc-100">
          <Stat label="Billed" value={<CountUp value={m.totalFeeValue} format={formatCompact} />} sub={`${m.totalStudents} students`} />
          <Stat label="Collected" value={<CountUp value={m.totalReceived} format={formatCompact} />} sub={`${m.collectionRate}% collection rate`} tone="green" />
          <Stat label="Outstanding" value={<CountUp value={m.totalOutstanding} format={formatCompact} />} />
          <Stat label="Overdue" value={<CountUp value={m.overduePaymentsAmount} format={formatCompact} />} tone={m.overduePaymentsAmount ? 'red' : 'default'} sub={`${m.overduePaymentsCount} installments`} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5">
          <UnderlineTabs
            value={type}
            onChange={(id) => setType(id as ReportType)}
            items={[
              { id: 'collection', label: 'Collections by program' },
              { id: 'aging', label: 'Outstanding & ageing', count: owing.length },
              { id: 'ledger', label: 'Transactions', count: scopedPayments.length },
            ]}
          />
        </div>

        {type === 'collection' && (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead className={theadClass}>
                <tr>
                  <th className={thClass}>Program</th>
                  <th className={cx(thClass, 'text-right')}>Students</th>
                  <th className={cx(thClass, 'text-right')}>Billed</th>
                  <th className={cx(thClass, 'text-right')}>Collected</th>
                  <th className={cx(thClass, 'text-right')}>Outstanding</th>
                  <th className={cx(thClass, 'w-44')}>Rate</th>
                </tr>
              </thead>
              <tbody>
                {m.programCollections
                  .filter((p) => program === 'all' || p.programId === program)
                  .map((p) => {
                    const pct = p.totalFee ? Math.round((p.received / p.totalFee) * 100) : 0;
                    return (
                      <tr key={p.programId} className={trClass}>
                        <td className={tdClass}>
                          <p className="font-medium text-zinc-900">{p.programName}</p>
                          <p className="text-xs text-zinc-500">{p.type}</p>
                        </td>
                        <td className={cx(tdClass, 'text-right num')}>{p.studentCount}</td>
                        <td className={cx(tdClass, 'text-right num')}>{formatCurrency(p.totalFee)}</td>
                        <td className={cx(tdClass, 'text-right num text-emerald-700')}>{formatCurrency(p.received)}</td>
                        <td className={cx(tdClass, 'text-right num font-medium')}>{formatCurrency(p.outstanding)}</td>
                        <td className={tdClass}>
                          <div className="flex items-center gap-2">
                            <Progress value={pct} tone={pct >= 100 ? 'green' : 'ink'} />
                            <span className="num text-xs text-zinc-500 w-9 text-right">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {type === 'aging' && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-5 border-b border-zinc-100">
              {buckets.map((b, i) => (
                <div key={b.label} className="rounded-xl bg-zinc-50 px-4 py-3">
                  <p className="text-xs text-zinc-500">{b.label}</p>
                  <p className={cx('num text-lg font-semibold mt-0.5', i >= 2 && b.amount > 0 ? 'text-red-600' : 'text-zinc-900')}>
                    {formatCompact(b.amount)}
                  </p>
                  <p className="text-xs text-zinc-500">{b.count} students</p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead className={theadClass}>
                  <tr>
                    <th className={thClass}>Student</th>
                    <th className={thClass}>Parent</th>
                    <th className={cx(thClass, 'text-right')}>Fee</th>
                    <th className={cx(thClass, 'text-right')}>Paid</th>
                    <th className={cx(thClass, 'text-right')}>Balance</th>
                    <th className={cx(thClass, 'text-right')}>Oldest overdue</th>
                  </tr>
                </thead>
                <tbody>
                  {owing.map(({ s, paid, balance, oldest }) => (
                    <tr key={s.id} className={trClass}>
                      <td className={tdClass}>
                        <p className="font-medium text-zinc-900">{s.fullName}</p>
                        <p className="text-xs text-zinc-500 truncate max-w-[220px]">{s.programName}</p>
                      </td>
                      <td className={tdClass}>
                        <p className="text-zinc-700">{s.parentName}</p>
                        <p className="text-xs text-zinc-500">{s.parentPhone}</p>
                      </td>
                      <td className={cx(tdClass, 'text-right num')}>{formatCurrency(s.totalProgramFee)}</td>
                      <td className={cx(tdClass, 'text-right num text-zinc-600')}>{formatCurrency(paid)}</td>
                      <td className={cx(tdClass, 'text-right num font-medium')}>{formatCurrency(balance)}</td>
                      <td className={cx(tdClass, 'text-right num', oldest > 0 ? 'text-red-600' : 'text-zinc-500')}>
                        {oldest > 0 ? `${oldest} days` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {type === 'ledger' && (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead className={theadClass}>
                <tr>
                  <th className={thClass}>Date</th>
                  <th className={thClass}>Receipt</th>
                  <th className={thClass}>Student</th>
                  <th className={thClass}>Method</th>
                  <th className={thClass}>Reference</th>
                  <th className={cx(thClass, 'text-right')}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {scopedPayments.map((p) => (
                  <tr key={p.id} className={trClass}>
                    <td className={cx(tdClass, 'whitespace-nowrap text-zinc-600')}>{formatDate(p.paymentDate)}</td>
                    <td className={cx(tdClass, 'font-mono text-xs')}>{p.receiptNumber}</td>
                    <td className={tdClass}>
                      <p className="text-zinc-900">{p.studentName}</p>
                      <p className="text-xs text-zinc-500 truncate max-w-[220px]">{p.programName}</p>
                    </td>
                    <td className={cx(tdClass, 'text-zinc-600 whitespace-nowrap')}>{shortMode(p.paymentMode)}</td>
                    <td className={cx(tdClass, 'font-mono text-xs text-zinc-500')}>{p.transactionReference}</td>
                    <td className={cx(tdClass, 'text-right num font-medium')}>{formatCurrency(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-zinc-200">
                  <td colSpan={5} className={cx(tdClass, 'text-zinc-500')}>
                    Total
                  </td>
                  <td className={cx(tdClass, 'text-right num font-semibold')}>
                    {formatCurrency(scopedPayments.reduce((s, p) => s + p.amount, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
