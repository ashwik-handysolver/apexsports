import React, { useState } from 'react';
import { ArrowRight, MapPin, Pencil, Plus, Trophy, UserRound, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Program } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { Button, Card, EmptyState, IconButton, PageHeader, Progress, SearchInput, SegmentedTabs, SportBanner, SportTag, SquadSheet, cx } from '../ui';
import { formatCompact, formatCurrency, todayISO } from '../../utils/formatters';
import { programSport } from '../../utils/sports';

interface ProgramListViewProps {
  onOpenCreateProgram: () => void;
  onEditProgram: (program: Program) => void;
  onSelectProgram: (programId: string) => void;
  onOpenProgram: (programId: string) => void;
}

const STATUSES = ['Active', 'Draft', 'Completed', 'Cancelled'];

const mon = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short' }).toUpperCase();

export const ProgramListView: React.FC<ProgramListViewProps> = ({ onOpenCreateProgram, onEditProgram, onSelectProgram, onOpenProgram }) => {
  const { programs, students, payments, installments } = useApp();
  const { canEdit } = useAuth();
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const today = todayISO();

  const q = search.trim().toLowerCase();
  const searched = programs.filter((p) => !q || [p.name, p.location, p.type, p.coordinatorName].some((f) => f?.toLowerCase().includes(q)));
  const filtered = searched.filter((p) => status === 'all' || p.status === status);
  const sportCount = new Set(programs.map((p) => programSport(p, students).key)).size;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Athletes · clinics, camps and tournaments"
        title="Programmes"
        description={`${programs.length} programmes across ${sportCount} sport${sportCount === 1 ? '' : 's'}, from home camps to international tours.`}
        actions={
          canEdit && (
            <Button variant="primary" icon={Plus} onClick={onOpenCreateProgram}>
              New programme
            </Button>
          )
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <SegmentedTabs
          label="Programme status"
          value={status}
          onChange={setStatus}
          items={[
            { id: 'all', label: 'All', count: searched.length },
            ...STATUSES.map((s) => ({ id: s, label: s, count: searched.filter((p) => p.status === s).length })).filter((s) => s.count > 0),
          ]}
        />
        <div className="flex-1" />
        <SearchInput placeholder="Programme, venue or coach" value={search} onChange={(e) => setSearch(e.target.value)} containerClassName="lg:w-64" aria-label="Search programmes" />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title="No programmes found"
            action={canEdit && <Button variant="primary" icon={Plus} onClick={onOpenCreateProgram}>New programme</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((p) => {
            const enrolled = students.filter((s) => s.programId === p.id);
            const billed = enrolled.reduce((sum, s) => sum + s.totalProgramFee, 0);
            const received = payments.filter((x) => x.programId === p.id).reduce((sum, x) => sum + x.amount, 0);
            const overdue = installments
              .filter((i) => i.programId === p.id && i.dueDate < today)
              .reduce((s, i) => s + Math.max(0, i.amount - (i.paidAmount || 0)), 0);
            const pct = billed > 0 ? Math.round((received / billed) * 100) : 0;
            const days = Math.max(1, Math.round((new Date(p.endDate).getTime() - new Date(p.startDate).getTime()) / 86400000) + 1);
            const plans = new Set(enrolled.map((s) => s.paymentPlan)).size;
            const sport = programSport(p, students);
            const sameMonth = p.startDate.slice(0, 7) === p.endDate.slice(0, 7);

            return (
              <article key={p.id} className="group relative flex flex-col bg-white rounded-xl shadow-card overflow-hidden transition-shadow duration-150 hover:shadow-hover">
                {/* Fixture header: sport photo, dates and type */}
                <SportBanner sport={sport} className="h-44" scrim="soft">
                  <div className="h-full flex flex-col justify-between p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SportTag sport={sport} variant="solid" />
                        <StatusBadge status={p.status} />
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-3 text-white">
                      <div>
                        <p className="score text-[38px]">
                          {p.startDate.slice(8, 10)}
                          <span className="text-white/45">–</span>
                          {p.endDate.slice(8, 10)}
                        </p>
                        <p className="eyebrow text-white/80 mt-1">
                          {mon(p.startDate)}
                          {!sameMonth && ` – ${mon(p.endDate)}`} {p.endDate.slice(0, 4)} · {days} days
                        </p>
                      </div>
                      <span className="eyebrow text-[10px] text-white/80 text-right">{p.type}</span>
                    </div>
                  </div>
                </SportBanner>
                <span className="h-[3px] shrink-0" style={{ backgroundColor: sport.color }} aria-hidden />

                {canEdit && (
                  <IconButton
                    icon={Pencil}
                    label={`Edit ${p.name}`}
                    size="xs"
                    onClick={() => onEditProgram(p)}
                    className="absolute z-10 top-3 right-3 text-white/85 bg-black/25 hover:bg-black/45 hover:text-white"
                  />
                )}

                <div className="flex flex-col flex-1 p-5">
                  <h3 className="text-[16px] font-bold leading-snug tracking-[-0.01em] text-zinc-900 line-clamp-2">
                    {/* The title's button covers the card so the whole card opens the programme */}
                    <button
                      onClick={() => onOpenProgram(p.id)}
                      className="text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-forest-600"
                    >
                      {p.name}
                    </button>
                  </h3>
                  <div className="mt-2 space-y-1 text-[13px] text-zinc-600">
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-400" aria-hidden /> <span className="truncate">{p.location}</span>
                    </p>
                    {p.coordinatorName && (
                      <p className="flex items-center gap-1.5 truncate">
                        <UserRound className="w-3.5 h-3.5 shrink-0 text-zinc-400" aria-hidden /> <span className="truncate">{p.coordinatorName}</span>
                      </p>
                    )}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 border-y border-zinc-200 divide-x divide-zinc-200">
                    <div className="py-2.5 pr-3">
                      <dt className="eyebrow text-[10px] text-zinc-500">Fee per athlete</dt>
                      <dd className="num mt-1 text-[15px] font-bold text-zinc-900">{formatCurrency(p.totalFee)}</dd>
                    </div>
                    <div className="py-2.5 pl-3">
                      <dt className="eyebrow text-[10px] text-zinc-500">Fee plans in use</dt>
                      <dd className="num mt-1 text-[15px] font-bold text-zinc-900">{plans || '–'}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 space-y-4 text-[13px]">
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="eyebrow text-[10px] text-zinc-500">Squad</span>
                        <span className="num text-zinc-900 font-semibold">
                          {enrolled.length} <span className="text-zinc-500 font-normal">/ {p.maxParticipants} places</span>
                        </span>
                      </div>
                      <SquadSheet filled={enrolled.length} total={p.maxParticipants} color={sport.color} />
                    </div>
                    <div>
                      <div className="flex justify-between mb-2">
                        <span className="eyebrow text-[10px] text-zinc-500">Collected</span>
                        <span className="num text-zinc-900 font-semibold">
                          {formatCompact(received)} <span className="text-zinc-500 font-normal">/ {formatCompact(billed)} · {pct}%</span>
                        </span>
                      </div>
                      <Progress value={pct} tone={pct >= 100 ? 'green' : 'accent'} label="Collected" />
                    </div>
                  </div>

                  <div className="mt-auto pt-5 flex items-center justify-between gap-2">
                    <span className={cx('text-[13px]', overdue > 0 ? 'text-red-700' : 'text-zinc-500')}>
                      {overdue > 0 ? (
                        <>
                          <span className="num font-bold">{formatCompact(overdue)}</span> overdue
                        </>
                      ) : (
                        'Nothing overdue'
                      )}
                    </span>
                    <Button size="xs" variant="ghost" icon={Users} iconRight={ArrowRight} onClick={() => onSelectProgram(p.id)} className="relative z-10 -mr-2">
                      Squad
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
