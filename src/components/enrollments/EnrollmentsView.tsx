import React, { useMemo, useState } from 'react';
import { ClipboardList, Info, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../common/StatusBadge';
import {
  AgeBadge,
  Avatar,
  SportTag,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Progress,
  SearchInput,
  SegmentedTabs,
  Select,
  cx,
  tableClass,
  tdClass,
  thClass,
  theadClass,
  trClass,
  trClickable,
} from '../ui';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ageGroup, sportMeta } from '../../utils/sports';

interface EnrollmentsViewProps {
  onNewEnrollment: () => void;
  onSelectStudent: (studentId: string) => void;
  onOpenProgram: (programId: string) => void;
}

/**
 * An enrollment is one student registered in one programme with a fee plan.
 * In this data model each student record holds exactly one enrollment.
 */
export const EnrollmentsView: React.FC<EnrollmentsViewProps> = ({ onNewEnrollment, onSelectStudent, onOpenProgram }) => {
  const { students, programs, payments } = useApp();
  const { canEdit } = useAuth();
  const [status, setStatus] = useState('Active');
  const [program, setProgram] = useState('all');
  const [search, setSearch] = useState('');

  const rows = useMemo(
    () =>
      students
        .map((s) => {
          const paid = payments.filter((p) => p.studentId === s.id).reduce((sum, p) => sum + p.amount, 0);
          return { s, paid, pct: s.totalProgramFee ? Math.round((paid / s.totalProgramFee) * 100) : 0 };
        })
        .sort((a, b) => b.s.enrollmentDate.localeCompare(a.s.enrollmentDate)),
    [students, payments]
  );

  const q = search.trim().toLowerCase();
  const scoped = rows.filter(
    ({ s }) => (program === 'all' || s.programId === program) && (!q || [s.fullName, s.studentId, s.programName, s.paymentPlan].some((f) => f.toLowerCase().includes(q)))
  );
  const filtered = scoped.filter(({ s }) => status === 'all' || s.status === status);
  const count = (st: string) => scoped.filter(({ s }) => s.status === st).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Athletes · registrations"
        title="Enrollments"
        description="Each athlete registered in a programme, with the fee plan they signed up to."
        actions={
          canEdit && (
            <Button variant="primary" icon={UserPlus} onClick={onNewEnrollment} kbd="N">
              New enrollment
            </Button>
          )
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SegmentedTabs
          label="Enrollment status"
          value={status}
          onChange={setStatus}
          items={[
            { id: 'Active', label: 'Active', count: count('Active') },
            { id: 'Completed', label: 'Completed', count: count('Completed') },
            { id: 'Withdrawn', label: 'Withdrawn', count: count('Withdrawn') },
            { id: 'all', label: 'All', count: scoped.length },
          ]}
        />
        <div className="flex-1" />
        <Select value={program} onChange={(e) => setProgram(e.target.value)} className="lg:w-60" aria-label="Programme">
          <option value="all">All programmes</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <SearchInput placeholder="Student, programme or plan" value={search} onChange={(e) => setSearch(e.target.value)} containerClassName="lg:w-64" aria-label="Search enrollments" />
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No enrollments here"
            action={canEdit && <Button variant="primary" icon={UserPlus} onClick={onNewEnrollment}>New enrollment</Button>}
          />
        ) : (
          <>
            {/* Phone: two-line rows */}
            <ul className="sm:hidden">
              {filtered.map(({ s, paid }) => (
                <li key={s.id}>
                  <button onClick={() => onSelectStudent(s.id)} className="w-full flex items-center gap-3 px-4 py-3 border-b border-zinc-200 text-left">
                    <Avatar name={s.fullName} sport={s.sport} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2">
                        <span className="text-[13px] font-medium text-zinc-900 truncate">{s.fullName}</span>
                        <span className="num text-[13px] text-zinc-900 shrink-0">{formatCurrency(s.totalProgramFee)}</span>
                      </span>
                      <span className="flex justify-between gap-2 text-xs text-zinc-500">
                        <span className="truncate">
                          {ageGroup(s.dateOfBirth) || '—'} · {s.programName}
                        </span>
                        <span className="num shrink-0">{formatCurrency(paid)} paid</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="hidden sm:block overflow-x-auto">
              <table className={tableClass}>
                <thead className={theadClass}>
                  <tr>
                    <th className={thClass}>Athlete</th>
                    <th className={thClass}>Age</th>
                    <th className={thClass}>Programme</th>
                    <th className={thClass}>Fee plan</th>
                    <th className={cx(thClass, 'hidden xl:table-cell')}>Enrolled</th>
                    <th className={cx(thClass, 'text-right hidden xl:table-cell')}>Fee</th>
                    <th className={cx(thClass, 'w-40')}>Paid</th>
                    <th className={thClass}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(({ s, paid, pct }) => (
                    <tr key={s.id} className={cx(trClass, trClickable)} onClick={() => onSelectStudent(s.id)}>
                      <td className={tdClass}>
                        <div className="flex items-center gap-3">
                          <Avatar name={s.fullName} sport={s.sport} size="md" />
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-zinc-900 truncate">{s.fullName}</p>
                            <p className="font-mono text-[11px] text-zinc-500">{s.studentId}</p>
                          </div>
                        </div>
                      </td>
                      <td className={tdClass}>
                        <AgeBadge dob={s.dateOfBirth} />
                      </td>
                      <td className={cx(tdClass, 'max-w-[240px]')} onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => onOpenProgram(s.programId)} className="block text-left font-medium text-zinc-800 hover:text-zinc-900 hover:underline underline-offset-2 truncate max-w-full">
                          {s.programName}
                        </button>
                        <SportTag sport={sportMeta(s.sport)} className="mt-1 text-[10px]" />
                      </td>
                      <td className={cx(tdClass, 'text-zinc-600 whitespace-nowrap')}>{s.paymentPlan}</td>
                      <td className={cx(tdClass, 'hidden xl:table-cell text-zinc-600 whitespace-nowrap')}>{formatDate(s.enrollmentDate)}</td>
                      <td className={cx(tdClass, 'hidden xl:table-cell num text-right font-semibold text-zinc-900 whitespace-nowrap')}>{formatCurrency(s.totalProgramFee)}</td>
                      <td className={tdClass}>
                        <div className="flex items-center gap-2">
                          <div className="w-16 shrink-0">
                            <Progress value={pct} tone={pct >= 100 ? 'green' : 'ink'} label="Share paid" />
                          </div>
                          <span className="num text-xs text-zinc-500 whitespace-nowrap">{formatCurrency(paid)}</span>
                        </div>
                      </td>
                      <td className={tdClass}>
                        <StatusBadge status={pct >= 100 ? 'Paid' : s.status} label={pct >= 100 ? 'Paid in full' : undefined} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};
