import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Download, Eye, MapPin, Mail, Phone, Plus, Users, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { StatusBadge } from '../common/StatusBadge';
import { ActionMenu, AgeBadge, Avatar, Button, EmptyState, IconButton, PageHeader, SearchInput, SegmentedTabs, Select, SportIcon, cx } from '../ui';
import { formatCompact, formatCurrency, formatDate, relativeDue, todayISO } from '../../utils/formatters';
import { SportMeta, ageGroup, ageOn, programSport, sportMeta } from '../../utils/sports';
import { Installment, Program, Student } from '../../types';

interface StudentListViewProps {
  onSelectStudent: (studentId: string) => void;
  onOpenEnrollStudent: () => void;
  onOpenRecordPayment: (studentId?: string) => void;
}

type BalanceFilter = 'all' | 'overdue' | 'balance' | 'paid';

const PAGE_SIZE = 12;

/* ----------------------------------------------------------------------
 * Instalment track: the fee plan drawn as segments, one per instalment,
 * sized by its share of the fee and coloured by where it stands.
 * ---------------------------------------------------------------------- */

type SegmentState = 'paid' | 'partial' | 'overdue' | 'today' | 'upcoming';

const segmentStyle: Record<SegmentState, { bar: string; label: string }> = {
  paid: { bar: 'bg-forest-600', label: 'Paid' },
  partial: { bar: 'bg-[linear-gradient(90deg,var(--color-forest-600)_50%,var(--color-forest-100)_50%)]', label: 'Part paid' },
  overdue: { bar: 'bg-red-500', label: 'Overdue' },
  today: { bar: 'bg-amber-500', label: 'Due today' },
  upcoming: { bar: 'bg-zinc-200', label: 'Upcoming' },
};

const segmentOf = (i: Installment, today: string): SegmentState => {
  const left = i.amount - (i.paidAmount || 0);
  if (left <= 0) return 'paid';
  if (i.dueDate < today) return 'overdue';
  if (i.dueDate === today) return 'today';
  return i.paidAmount > 0 ? 'partial' : 'upcoming';
};

const InstalmentTrack: React.FC<{ instalments: Installment[]; pct: number; today: string }> = ({ instalments, pct, today }) => {
  if (instalments.length === 0) {
    // No schedule: a single bar for the share paid
    return (
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-200" role="img" aria-label={`${pct}% of the fee paid, no instalment schedule`}>
        <span className="bar-sprint h-full bg-forest-600" style={{ width: `${pct}%` }} />
      </div>
    );
  }
  const total = instalments.reduce((s, i) => s + i.amount, 0) || 1;
  return (
    <div
      className="flex h-2 w-full gap-[3px]"
      role="img"
      aria-label={instalments.map((i) => `${i.installmentName}: ${segmentStyle[segmentOf(i, today)].label}`).join(', ')}
    >
      {instalments.map((i) => {
        const state = segmentOf(i, today);
        return (
          <span
            key={i.id}
            title={`${i.installmentName} · ${formatCurrency(i.amount)} · due ${formatDate(i.dueDate)} · ${segmentStyle[state].label}`}
            className={cx('bar-sprint h-full rounded-full', segmentStyle[state].bar)}
            style={{ width: `${(i.amount / total) * 100}%` }}
          />
        );
      })}
    </div>
  );
};

/* ---------------------------------------------------------------------- */

interface Row {
  s: Student;
  paid: number;
  balance: number;
  pct: number;
  overdueAmount: number;
  nextDue?: Installment;
  instalments: Installment[];
}

export const StudentListView: React.FC<StudentListViewProps> = ({ onSelectStudent, onOpenEnrollStudent, onOpenRecordPayment }) => {
  const { students, programs, payments, reminders, selectedProgramId, setSelectedProgramId } = useApp();
  const { canEdit } = useAuth();

  const [search, setSearch] = useState('');
  const [program, setProgram] = useState<string>(selectedProgramId || 'all');
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('all');
  const [sport, setSport] = useState('all');
  const [page, setPage] = useState(1);
  const today = todayISO();

  // One row model per student with everything the register needs
  const rows = useMemo<Row[]>(
    () =>
      students.map((s) => {
        const paid = payments.filter((p) => p.studentId === s.id).reduce((sum, p) => sum + p.amount, 0);
        const balance = Math.max(0, s.totalProgramFee - paid);
        const overdue = reminders.filter((r) => r.studentId === s.id && r.status === 'Overdue');
        const instalments = dbStore.getInstallments(s.id).sort((a, b) => a.installmentNumber - b.installmentNumber || a.dueDate.localeCompare(b.dueDate));
        const nextDue = instalments.filter((i) => i.amount - (i.paidAmount || 0) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
        return {
          s,
          paid,
          balance,
          pct: s.totalProgramFee > 0 ? Math.round((paid / s.totalProgramFee) * 100) : 0,
          overdueAmount: overdue.reduce((sum, r) => sum + r.amountDue, 0),
          nextDue,
          instalments,
        };
      }),
    [students, payments, reminders]
  );

  const q = search.trim().toLowerCase();
  const inProgram = rows.filter((r) => program === 'all' || r.s.programId === program);
  // Sports on the register, most athletes first
  const sports = Object.entries(inProgram.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.s.sport]: (acc[r.s.sport] || 0) + 1 }), {})).sort(
    (a, b) => b[1] - a[1]
  );
  const matched = inProgram.filter(
    ({ s }) =>
      (sport === 'all' || s.sport === sport) &&
      (!q || [s.fullName, s.studentId, s.email, s.parentName, s.phoneNumber, s.sport].some((f) => f?.toLowerCase().includes(q)))
  );

  const counts = {
    all: matched.length,
    overdue: matched.filter((r) => r.overdueAmount > 0).length,
    balance: matched.filter((r) => r.balance > 0).length,
    paid: matched.filter((r) => r.balance === 0).length,
  };

  // Kept in programme order so each squad stays together across pages
  const programOrder = new Map(programs.map((p, i) => [p.id, i]));
  const filtered = matched
    .filter((r) =>
      balanceFilter === 'overdue' ? r.overdueAmount > 0 : balanceFilter === 'balance' ? r.balance > 0 : balanceFilter === 'paid' ? r.balance === 0 : true
    )
    .sort((a, b) => (programOrder.get(a.s.programId) ?? 99) - (programOrder.get(b.s.programId) ?? 99));

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const totalBalance = filtered.reduce((sum, r) => sum + r.balance, 0);

  // Squads on this page, with totals over every filtered athlete in the squad
  const squads = useMemo(() => {
    const groups: { program?: Program; programId: string; sport: SportMeta; rows: Row[]; all: Row[] }[] = [];
    pageRows.forEach((r) => {
      let g = groups.find((x) => x.programId === r.s.programId);
      if (!g) {
        const p = programs.find((x) => x.id === r.s.programId);
        g = {
          program: p,
          programId: r.s.programId,
          sport: p ? programSport(p, students) : sportMeta(r.s.sport),
          rows: [],
          all: filtered.filter((x) => x.s.programId === r.s.programId),
        };
        groups.push(g);
      }
      g.rows.push(r);
    });
    return groups;
  }, [pageRows, filtered, programs, students]);

  const exportCsv = () => {
    const header = ['Student ID', 'Name', 'Parent', 'Phone', 'Program', 'Plan', 'Fee', 'Paid', 'Balance'];
    const lines = filtered.map(({ s, paid, balance }) =>
      [s.studentId, s.fullName, s.parentName, s.phoneNumber, s.programName, s.paymentPlan, s.totalProgramFee, paid, balance]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'students.csv';
    a.click();
  };

  const programName = programs.find((p) => p.id === program)?.name;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Athletes · squad register"
        title="Students"
        description={`${students.length} athletes across ${programs.length} programmes and ${new Set(students.map((s) => s.sport)).size} sports.`}
        actions={
          <>
            <Button icon={Download} onClick={exportCsv}>
              Export
            </Button>
            {canEdit && (
              <Button variant="primary" icon={Plus} onClick={onOpenEnrollStudent} kbd="N">
                Enroll student
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SegmentedTabs
          value={balanceFilter}
          onChange={(id) => {
            setBalanceFilter(id as BalanceFilter);
            setPage(1);
          }}
          items={[
            { id: 'all', label: 'All', count: counts.all },
            { id: 'overdue', label: 'Overdue', count: counts.overdue },
            { id: 'balance', label: 'Has balance', count: counts.balance },
            { id: 'paid', label: 'Paid in full', count: counts.paid },
          ]}
        />
        <div className="flex-1" />
        <Select
          value={program}
          onChange={(e) => {
            setProgram(e.target.value);
            setSelectedProgramId(e.target.value === 'all' ? null : e.target.value);
            setPage(1);
          }}
          className="lg:w-56"
        >
          <option value="all">All programmes</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <SearchInput
          placeholder="Name, ID, parent or phone"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          containerClassName="lg:w-64"
        />
      </div>

      {/* Sport filter: each sport with its glyph and kit colour */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar -mt-1 border-b border-zinc-200" role="group" aria-label="Filter by sport">
        {[['all', inProgram.length] as [string, number], ...sports].map(([key, n]) => {
          const active = sport === key;
          const meta = key === 'all' ? null : sportMeta(key);
          return (
            <button
              key={key}
              onClick={() => {
                setSport(key);
                setPage(1);
              }}
              aria-pressed={active}
              className={cx(
                'relative h-10 px-3 first:pl-0 inline-flex items-center gap-2 text-[13px] font-medium whitespace-nowrap transition-colors',
                active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'
              )}
            >
              {meta && (
                <span style={{ color: meta.color }} className="inline-flex">
                  <SportIcon sport={meta} className="w-4 h-4" strokeWidth={1.9} />
                </span>
              )}
              {meta ? meta.label : 'All sports'}
              <span className="num text-[11px] text-zinc-400">{n}</span>
              {active && <span className={cx('absolute right-3 -bottom-px h-[2px] bg-zinc-900', key === 'all' ? 'left-0' : 'left-3')} aria-hidden />}
            </button>
          );
        })}
      </div>

      {program !== 'all' && (
        <div className="flex items-center gap-2 text-[13px]">
          <span className="inline-flex items-center gap-1.5 h-7 pl-2.5 pr-1 rounded-lg bg-white shadow-card text-zinc-700">
            Programme: <span className="font-medium text-zinc-900 truncate max-w-[280px]">{programName}</span>
            <button
              aria-label="Clear programme filter"
              onClick={() => {
                setProgram('all');
                setSelectedProgramId(null);
              }}
              className="p-0.5 rounded hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        </div>
      )}

      {pageRows.length === 0 ? (
        <div className="bg-white rounded-xl shadow-card">
          <EmptyState icon={Users} title="No students match" description="Try another sport, programme or balance filter." />
        </div>
      ) : (
        <div className="space-y-7">
          {squads.map((g) => {
            const billed = g.all.reduce((s, r) => s + r.s.totalProgramFee, 0);
            const collected = g.all.reduce((s, r) => s + r.paid, 0);
            const rate = billed > 0 ? Math.round((collected / billed) * 100) : 0;
            const late = g.all.filter((r) => r.overdueAmount > 0).length;
            return (
              <section key={g.programId} aria-label={g.program?.name || 'Squad'}>
                {/* Squad header: everything the rows no longer repeat */}
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0" style={{ backgroundColor: g.sport.tint, color: g.sport.color }} aria-hidden>
                      <SportIcon sport={g.sport} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-zinc-900 truncate">{g.program?.name || g.rows[0].s.programName}</h2>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-zinc-500">
                        <span className="font-semibold" style={{ color: g.sport.color }}>
                          {g.sport.label}
                        </span>
                        {g.program && (
                          <>
                            <span aria-hidden>·</span>
                            <span>
                              {formatDate(g.program.startDate)} – {formatDate(g.program.endDate)}
                            </span>
                            <span aria-hidden className="hidden sm:inline">
                              ·
                            </span>
                            <span className="hidden sm:inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" aria-hidden />
                              {g.program.location.split(',')[0]}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <dl className="flex items-center gap-5 text-[12px]">
                    <div>
                      <dt className="text-zinc-500">Squad</dt>
                      <dd className="num mt-0.5 font-semibold text-zinc-900">
                        {g.all.length}
                        {g.program && <span className="font-normal text-zinc-500"> / {g.program.maxParticipants}</span>}
                      </dd>
                    </div>
                    <div className="min-w-[132px]">
                      <dt className="text-zinc-500">
                        Collected <span className="num font-semibold text-zinc-900">{rate}%</span>
                      </dt>
                      <dd className="mt-1.5 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                        <span className="bar-sprint block h-full rounded-full" style={{ width: `${rate}%`, backgroundColor: g.sport.color }} />
                      </dd>
                    </div>
                    {late > 0 && (
                      <div>
                        <dt className="text-zinc-500">Overdue</dt>
                        <dd className="num mt-0.5 font-semibold text-red-700">{late}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Athletes */}
                <ul className="bg-white rounded-xl shadow-card overflow-hidden divide-y divide-zinc-100">
                  {g.rows.map(({ s, paid, balance, pct, overdueAmount, nextDue, instalments }) => {
                    const age = ageOn(s.dateOfBirth);
                    const settled = balance === 0;
                    const late = overdueAmount > 0;
                    const statusNote = s.status !== 'Active' ? s.status : null;
                    return (
                      <li key={s.id} className="group relative">
                        {late && <span className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-red-500" aria-hidden />}

                        {/* Phone */}
                        <button onClick={() => onSelectStudent(s.id)} className="md:hidden w-full flex items-center gap-3 px-4 py-3 text-left active:bg-zinc-50">
                          <Avatar name={s.fullName} sport={s.sport} size="md" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="text-[14px] font-semibold text-zinc-900 truncate">{s.fullName}</span>
                              <span className={cx('num text-[13px] font-bold shrink-0', settled ? 'text-emerald-700' : late ? 'text-red-700' : 'text-zinc-900')}>
                                {settled ? 'Paid' : formatCurrency(balance)}
                              </span>
                            </span>
                            <span className="block mt-1.5">
                              <InstalmentTrack instalments={instalments} pct={pct} today={today} />
                            </span>
                            <span className="flex items-baseline justify-between gap-3 mt-1">
                              <span className="text-xs text-zinc-500 truncate">
                                {ageGroup(s.dateOfBirth) || '—'} · {s.paymentPlan}
                              </span>
                              <span className={cx('text-xs shrink-0', late ? 'text-red-700' : 'text-zinc-500')}>
                                {late ? `${formatCompact(overdueAmount)} overdue` : nextDue ? relativeDue(nextDue.dueDate) : ''}
                              </span>
                            </span>
                          </span>
                        </button>

                        {/* Desktop */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelectStudent(s.id)}
                          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelectStudent(s.id))}
                          className="hidden md:grid grid-cols-[minmax(0,1.25fr)_minmax(0,1.35fr)_minmax(0,0.8fr)_150px_88px] xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,0.9fr)_170px_96px] items-center gap-x-6 pl-5 pr-3 py-3.5 cursor-pointer hover:bg-zinc-50/80 transition-colors outline-none focus-visible:bg-zinc-50"
                        >
                          {/* Athlete */}
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar name={s.fullName} sport={s.sport} size="md" />
                            <div className="min-w-0">
                              <p className="flex items-center gap-2 min-w-0">
                                <span className="text-[14px] font-semibold text-zinc-900 truncate group-hover:underline underline-offset-2">{s.fullName}</span>
                                {statusNote && <StatusBadge status={statusNote} />}
                              </p>
                              <p className="mt-1 flex items-center gap-1.5 text-[12px] text-zinc-500 min-w-0">
                                <AgeBadge dob={s.dateOfBirth} />
                                <span className="num whitespace-nowrap">
                                  {age ?? '—'} yrs · {s.gender === 'Male' ? 'M' : s.gender === 'Female' ? 'F' : 'X'}
                                </span>
                                <span className="font-mono text-[11px] text-zinc-400 truncate">{s.studentId}</span>
                              </p>
                            </div>
                          </div>

                          {/* Fee plan as an instalment track */}
                          <div className="min-w-0">
                            <div className="flex items-baseline justify-between gap-3 text-[12px] mb-1.5">
                              <span className="text-zinc-500 truncate">{s.paymentPlan}</span>
                              <span className="num text-zinc-600 shrink-0">
                                <span className="font-semibold text-zinc-900">{formatCompact(paid)}</span> / {formatCompact(s.totalProgramFee)}
                              </span>
                            </div>
                            <InstalmentTrack instalments={instalments} pct={pct} today={today} />
                          </div>

                          {/* Parent */}
                          <div className="min-w-0 text-[12px]">
                            <p className="text-zinc-800 truncate">{s.parentName}</p>
                            <p className="num text-zinc-500 truncate">{s.parentPhone || s.phoneNumber}</p>
                          </div>

                          {/* Balance, with its state in words */}
                          <div className="text-right min-w-0">
                            {settled ? (
                              <p className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-700">
                                <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden /> Paid in full
                              </p>
                            ) : (
                              <>
                                <p className="num text-[15px] font-bold text-zinc-900">{formatCurrency(balance)}</p>
                                <p className={cx('text-[12px] truncate', late ? 'text-red-700 font-medium' : 'text-zinc-500')}>
                                  {late ? `${formatCompact(overdueAmount)} overdue` : nextDue ? relativeDue(nextDue.dueDate) : 'Not scheduled'}
                                </p>
                              </>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {canEdit && !settled && (
                              <Button size="xs" className="lg:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity" onClick={() => onOpenRecordPayment(s.id)}>
                                Record
                              </Button>
                            )}
                            <ActionMenu
                              label={`More actions for ${s.fullName}`}
                              items={[
                                { label: 'View student', icon: Eye, onSelect: () => onSelectStudent(s.id) },
                                { label: 'Call parent', icon: Phone, onSelect: () => (window.location.href = `tel:${s.parentPhone || s.phoneNumber}`) },
                                ...(s.email ? [{ label: 'Email student', icon: Mail, onSelect: () => (window.location.href = `mailto:${s.email}`) }] : []),
                              ]}
                            />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {/* Totals, legend and paging */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-1 text-[13px] text-zinc-500">
        <span>
          <span className="num text-zinc-900 font-semibold">{filtered.length}</span> athletes ·{' '}
          <span className="num text-zinc-900 font-semibold">{formatCurrency(totalBalance)}</span> outstanding
        </span>
        <ul className="hidden md:flex items-center gap-4 text-[12px]" aria-label="Instalment track legend">
          {(['paid', 'partial', 'today', 'overdue', 'upcoming'] as SegmentState[]).map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5">
              <span className={cx('w-4 h-1.5 rounded-full', segmentStyle[k].bar)} aria-hidden />
              {segmentStyle[k].label}
            </li>
          ))}
        </ul>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <span className="num mr-2">
              {current} / {totalPages}
            </span>
            <IconButton icon={ChevronLeft} label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)} className="disabled:opacity-30" />
            <IconButton icon={ChevronRight} label="Next page" disabled={current === totalPages} onClick={() => setPage(current + 1)} className="disabled:opacity-30" />
          </div>
        )}
      </div>
    </div>
  );
};
