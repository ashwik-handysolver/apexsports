import React, { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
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
import { formatCurrency, formatDate, relativeDue } from '../../utils/formatters';

interface InstallmentsTimelineViewProps {
  onOpenRecordPayment: (studentId: string) => void;
  onSelectStudent: (studentId: string) => void;
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'Overdue', label: 'Overdue' },
  { id: 'Due Today', label: 'Due today' },
  { id: 'Pending', label: 'Upcoming' },
  { id: 'Partially Paid', label: 'Part paid' },
  { id: 'Paid', label: 'Paid' },
];

export const InstallmentsTimelineView: React.FC<InstallmentsTimelineViewProps> = ({ onOpenRecordPayment, onSelectStudent }) => {
  const { students } = useApp();
  const { canEdit } = useAuth();
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');

  const all = dbStore.getInstallments();
  const byId = new Map(students.map((s) => [s.id, s]));
  const q = search.trim().toLowerCase();

  const searched = all.filter((ins) => {
    const s = byId.get(ins.studentId);
    return !q || [ins.installmentName, s?.fullName, s?.studentId, s?.programName].some((f) => f?.toLowerCase().includes(q));
  });
  const filtered = searched
    .filter((i) => status === 'all' || i.status === status)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Finance · schedule" title="Instalments" description="Every instalment across the academy, by due date." />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SegmentedTabs
          value={status}
          onChange={setStatus}
          items={FILTERS.map((f) => ({
            ...f,
            count: f.id === 'all' ? searched.length : searched.filter((i) => i.status === f.id).length,
          }))}
        />
        <div className="flex-1" />
        <SearchInput placeholder="Student or instalment" value={search} onChange={(e) => setSearch(e.target.value)} containerClassName="lg:w-64" />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>Student</th>
                <th className={thClass}>Instalment</th>
                <th className={thClass}>Due</th>
                <th className={cx(thClass, 'text-right')}>Amount</th>
                <th className={cx(thClass, 'text-right')}>Remaining</th>
                <th className={thClass}>Status</th>
                <th className={thClass} />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState icon={CalendarClock} title="No instalments here" />
                  </td>
                </tr>
              ) : (
                filtered.map((ins) => {
                  const s = byId.get(ins.studentId);
                  const remaining = Math.max(0, ins.amount - (ins.paidAmount || 0));
                  const late = ins.status === 'Overdue';
                  return (
                    <tr key={ins.id} className={cx(trClass, trClickable, 'group')} onClick={() => onSelectStudent(ins.studentId)}>
                      <td className={tdClass}>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={s?.fullName || '?'} sport={s?.sport} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-zinc-900 truncate">{s?.fullName || 'Unknown'}</p>
                            <p className="text-xs text-zinc-500 truncate max-w-[220px]">{s?.programName}</p>
                          </div>
                        </div>
                      </td>
                      <td className={tdClass}>
                        <p className="text-zinc-700">{ins.installmentName}</p>
                        <p className="text-xs text-zinc-500">{ins.percentage}% of fee</p>
                      </td>
                      <td className={cx(tdClass, 'whitespace-nowrap')}>
                        <p className="text-zinc-700">{formatDate(ins.dueDate)}</p>
                        {remaining > 0 && (
                          <p className={cx('text-xs', late ? 'text-red-700' : ins.status === 'Due Today' ? 'text-amber-700' : 'text-zinc-500')}>
                            {relativeDue(ins.dueDate)}
                          </p>
                        )}
                      </td>
                      <td className={cx(tdClass, 'text-right num text-zinc-700 whitespace-nowrap')}>{formatCurrency(ins.amount)}</td>
                      <td className={cx(tdClass, 'text-right num font-medium whitespace-nowrap', remaining ? 'text-zinc-900' : 'text-zinc-500')}>
                        {formatCurrency(remaining)}
                      </td>
                      <td className={tdClass}>
                        <StatusBadge status={ins.status === 'Pending' ? 'Upcoming' : ins.status} />
                      </td>
                      <td className={cx(tdClass, 'text-right')} onClick={(e) => e.stopPropagation()}>
                        {canEdit && remaining > 0 && (
                          <Button size="xs" className="lg:opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => onOpenRecordPayment(ins.studentId)}>
                            Record
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
