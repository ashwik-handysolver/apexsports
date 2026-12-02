import React, { useMemo, useState } from 'react';
import { ArrowRight, BellRing, CheckCircle2, CreditCard, FileText, Mail, MapPin, MessageCircle, Receipt, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { buildAnalytics, Priority } from '../../services/analytics';
import { MethodBreakdown, MonthlyCollectionsChart } from '../charts';
import { StatusBadge } from '../common/StatusBadge';
import {
  ActionMenu,
  Avatar,
  Button,
  CountBadge,
  CountUp,
  CourtLines,
  EmptyState,
  Progress,
  Section,
  SectionHeading,
  SegmentedTabs,
  Select,
  SportBanner,
  SportIcon,
  SportTag,
  SquadSheet,
  Stripe,
  cx,
} from '../ui';
import { KpiCard } from './KpiCard';
import { SendMessageDialog } from '../common/SendMessageDialog';
import { daysFromToday, formatCompact, formatCurrency, formatDate, relativeDue, shortMode, todayISO } from '../../utils/formatters';
import { SportMeta, programSport, sportMeta } from '../../utils/sports';
import { Payment, Program, Student } from '../../types';

interface DashboardViewProps {
  onOpenRecordPayment: (studentId?: string) => void;
  onOpenEnrollStudent: () => void;
  onSelectReceipt: (receiptId: string) => void;
  onSelectStudent: (studentId: string) => void;
  onSelectInvoice: (invoiceId: string) => void;
  onOpenProgram: (programId: string) => void;
}

type QueueFilter = 'all' | 'overdue' | 'today' | 'upcoming';

const QUEUE_ROWS = 6;
/** Daylight training ground: match balls on the pitch, goal behind */
const HERO_PHOTO = 'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=1800&auto=format&fit=crop&q=75';
/** Full-bleed bands cancel the page gutters set in App's <main> */
const BLEED = '-mx-4 sm:-mx-6 lg:-mx-8';
const GUTTER = 'px-4 sm:px-6 lg:px-8';

const priorityStyle: Record<Priority, { bar: string; label: string }> = {
  critical: { bar: 'bg-red-600', label: 'Critical' },
  high: { bar: 'bg-red-400', label: 'High' },
  medium: { bar: 'bg-amber-500', label: 'Medium' },
  today: { bar: 'bg-amber-500', label: 'Due today' },
  upcoming: { bar: 'bg-zinc-300', label: 'Upcoming' },
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const mon = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short' }).toUpperCase();
const dd = (iso: string) => iso.slice(8, 10);
const venueOf = (location: string) => location.split(',')[0].trim();
const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);

type Phase = 'running' | 'upcoming' | 'finished';
const phaseOf = (p: Program, today: string): Phase => (p.startDate <= today && p.endDate >= today ? 'running' : p.startDate > today ? 'upcoming' : 'finished');

/** One line describing where a programme is in its life: "Day 3 of 15", "Starts tomorrow", "Finished 24 Oct 2026" */
const phaseLine = (p: Program, today: string) => {
  const phase = phaseOf(p, today);
  if (phase === 'running') return `Day ${daysBetween(p.startDate, today) + 1} of ${daysBetween(p.startDate, p.endDate) + 1}`;
  if (phase === 'upcoming') {
    const d = daysFromToday(p.startDate);
    return d === 1 ? 'Starts tomorrow' : `Starts in ${d} days`;
  }
  return `Finished ${formatDate(p.endDate)}`;
};

const phaseOrder: Record<Phase, number> = { running: 0, upcoming: 1, finished: 2 };

interface SportLine {
  sport: SportMeta;
  athletes: number;
  active: number;
  billed: number;
  collected: number;
  rate: number;
}

/** Athletes and fees grouped by sport, biggest squad first */
const groupBySport = (scope: Student[], payments: Payment[]): SportLine[] => {
  const paid = new Map<string, number>();
  payments.forEach((p) => paid.set(p.studentId, (paid.get(p.studentId) || 0) + p.amount));
  const groups = new Map<string, SportLine>();
  scope.forEach((s) => {
    const sport = sportMeta(s.sport);
    const g = groups.get(sport.key) || { sport, athletes: 0, active: 0, billed: 0, collected: 0, rate: 0 };
    g.athletes += 1;
    if (s.status === 'Active') g.active += 1;
    g.billed += s.totalProgramFee;
    g.collected += paid.get(s.id) || 0;
    groups.set(sport.key, g);
  });
  return [...groups.values()]
    .map((g) => ({ ...g, rate: g.billed > 0 ? Math.round((g.collected / g.billed) * 100) : 0 }))
    .sort((x, y) => y.athletes - x.athletes);
};

/** Date block, as on a fixture list: month over the day range */
const DateBlock: React.FC<{ start: string; end: string; className?: string }> = ({ start, end, className }) => (
  <span className={cx('inline-flex flex-col items-center rounded-lg bg-white px-2.5 py-1.5 text-center shadow-[0_1px_2px_rgb(12_20_16/0.12)]', className)}>
    <span className="eyebrow text-[10px] text-zinc-500 leading-none">
      {mon(start)}
      {mon(start) !== mon(end) && `–${mon(end)}`}
    </span>
    <span className="score text-[22px] text-zinc-900 mt-1 leading-none">
      {dd(start)}–{dd(end)}
    </span>
  </span>
);

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenRecordPayment,
  onSelectReceipt,
  onSelectStudent,
  onSelectInvoice,
  onOpenProgram,
}) => {
  const { programs, students, payments, receipts, invoices, reminders, installments, setCurrentTab } = useApp();
  const { canEdit, currentUser } = useAuth();
  const [programId, setProgramId] = useState('all');
  const [months, setMonths] = useState(6);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [compose, setCompose] = useState<{ id: string; channel: 'whatsapp' | 'email' } | null>(null);

  const a = useMemo(
    () => buildAnalytics({ students, programs, payments, receipts, invoices, reminders, installments }, { programId, months }),
    [students, programs, payments, receipts, invoices, reminders, installments, programId, months]
  );

  const today = todayISO();
  const sportOf = useMemo(() => new Map(students.map((s) => [s.id, s.sport])), [students]);

  /* Programmes in calendar order: running, then upcoming, then most recently finished */
  const calendar = useMemo(
    () =>
      programs
        .filter((p) => p.status !== 'Cancelled')
        .map((p) => {
          const squad = students.filter((s) => s.programId === p.id);
          const billed = squad.reduce((sum, s) => sum + s.totalProgramFee, 0);
          const collected = payments.filter((x) => x.programId === p.id).reduce((sum, x) => sum + x.amount, 0);
          const overdue = installments
            .filter((i) => i.programId === p.id && i.dueDate < today)
            .reduce((sum, i) => sum + Math.max(0, i.amount - (i.paidAmount || 0)), 0);
          return {
            p,
            sport: programSport(p, students),
            phase: phaseOf(p, today),
            squad: squad.length,
            billed,
            collected,
            overdue,
            rate: billed > 0 ? Math.round((collected / billed) * 100) : 0,
          };
        })
        .sort((x, y) =>
          phaseOrder[x.phase] !== phaseOrder[y.phase]
            ? phaseOrder[x.phase] - phaseOrder[y.phase]
            : x.phase === 'finished'
            ? y.p.endDate.localeCompare(x.p.endDate)
            : x.p.startDate.localeCompare(y.p.startDate)
        ),
    [programs, students, payments, installments, today]
  );
  const fixture = calendar[0];
  const fixtureSport = fixture?.sport;

  const queueCounts = {
    all: a.queue.length,
    overdue: a.queue.filter((q) => q.reminder.status === 'Overdue').length,
    today: a.queue.filter((q) => q.reminder.status === 'Due Today').length,
    upcoming: a.queue.filter((q) => q.reminder.status === 'Upcoming').length,
  };
  const queue = a.queue.filter((q) =>
    queueFilter === 'overdue'
      ? q.reminder.status === 'Overdue'
      : queueFilter === 'today'
      ? q.reminder.status === 'Due Today'
      : queueFilter === 'upcoming'
      ? q.reminder.status === 'Upcoming'
      : true
  );

  const dateLine = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const summary =
    a.overdueCount + a.dueTodayCount === 0
      ? 'Nothing is overdue or due today.'
      : [
          a.overdueCount > 0 && `${formatCompact(a.overdueAmount)} is overdue across ${a.overdueCount} instalment${a.overdueCount === 1 ? '' : 's'}`,
          a.dueTodayCount > 0 ? `${formatCompact(a.dueTodayAmount)} is due today` : 'nothing else is due today',
        ]
          .filter(Boolean)
          .join(', and ') + '.';

  const periodLabel = `last ${months} months`;
  const comparison =
    a.period.change === null
      ? a.period.prevCollected === 0 && a.period.collected > 0
        ? 'no payments in the previous period'
        : 'no earlier period to compare'
      : `${a.period.change >= 0 ? '+' : ''}${a.period.change}% vs previous ${months} months`;

  // Sport lines: the whole academy for the hero, the selected programme for the fee panel
  const academySports = useMemo(() => groupBySport(students, payments), [students, payments]);
  const scopedSports = useMemo(
    () => groupBySport(students.filter((s) => programId === 'all' || s.programId === programId), payments),
    [students, payments, programId]
  );
  const academyStats = [
    { value: students.filter((s) => s.status === 'Active').length, label: 'Active athletes', sub: `of ${students.length} enrolled` },
    { value: programs.filter((p) => p.status === 'Active').length, label: 'Active programmes', sub: `${calendar.filter((c) => c.phase === 'upcoming').length} starting soon` },
  ];

  // Overdue money by how late it is, and the next instalment still to fall due (programme filter applies)
  const scopedIns = installments.filter((i) => (programId === 'all' || i.programId === programId) && i.amount - (i.paidAmount || 0) > 0);
  const lateIns = scopedIns.filter((i) => i.dueDate < today);
  const ageing = [
    { label: '1–30 days', from: 1, to: 30, bar: 'bg-amber-500' },
    { label: '31–60 days', from: 31, to: 60, bar: 'bg-red-400' },
    { label: '61–90 days', from: 61, to: 90, bar: 'bg-red-500' },
    { label: '90+ days', from: 91, to: Infinity, bar: 'bg-red-700' },
  ].map((b) => {
    const list = lateIns.filter((i) => {
      const late = -daysFromToday(i.dueDate);
      return late >= b.from && late <= b.to;
    });
    return { ...b, count: list.length, amount: list.reduce((s, i) => s + (i.amount - (i.paidAmount || 0)), 0) };
  });
  const lateTotal = ageing.reduce((s, b) => s + b.amount, 0);
  const oldestLate = lateIns.reduce((m, i) => Math.max(m, -daysFromToday(i.dueDate)), 0);
  const nextDue = [...scopedIns].filter((i) => i.dueDate > today).sort((x, y) => x.dueDate.localeCompare(y.dueDate))[0];
  const nextDueGroup = nextDue ? scopedIns.filter((i) => i.dueDate === nextDue.dueDate) : [];

  // Each small fee figure split by sport, largest first
  const bySport = (rows: { studentId: string; amount: number }[]) => {
    const totals = new Map<string, { sport: SportMeta; amount: number }>();
    rows.forEach((r) => {
      const sport = sportMeta(sportOf.get(r.studentId));
      const t = totals.get(sport.key) || { sport, amount: 0 };
      t.amount += r.amount;
      totals.set(sport.key, t);
    });
    return [...totals.values()].filter((t) => t.amount > 0).sort((x, y) => y.amount - x.amount);
  };
  const owedOf = (i: (typeof scopedIns)[number]) => ({ studentId: i.studentId, amount: i.amount - (i.paidAmount || 0) });
  const outstandingBySport = scopedSports.map((g) => ({ sport: g.sport, amount: Math.max(0, g.billed - g.collected) })).filter((s) => s.amount > 0);
  const overdueBySport = bySport(lateIns.map(owedOf));
  const expectedBySport = bySport(scopedIns.filter((i) => daysFromToday(i.dueDate) >= 0 && daysFromToday(i.dueDate) <= 30).map(owedOf));

  const split = [
    { label: 'Collected', value: a.collected, bar: 'bg-lime' },
    { label: 'Overdue', value: a.overdueAmount, bar: 'bg-red-400' },
    { label: 'Due today', value: a.dueTodayAmount, bar: 'bg-amber-500' },
    { label: 'Not yet due', value: a.notYetDue, bar: 'bg-white/20' },
  ].filter((s) => s.value > 0 || s.label === 'Collected' || s.label === 'Overdue');

  return (
    <div>
      {/* ============ Hero: greeting, the programme on the calendar, the academy at a glance ============ */}
      <section className={cx('relative overflow-hidden bg-forest-900 text-white -mt-5 lg:-mt-6', BLEED)}>
        <img src={HERO_PHOTO} alt="" aria-hidden decoding="async" className="absolute inset-0 w-full h-full object-cover object-[50%_62%]" />
        {/* Shade only behind the text; the right of the photo stays bright */}
        <div
          className="absolute inset-0 bg-[linear-gradient(0deg,rgb(11_43_30/0.95)_35%,rgb(11_43_30/0.82))] lg:bg-[linear-gradient(90deg,rgb(11_43_30/0.94)_0%,rgb(11_43_30/0.9)_42%,rgb(11_43_30/0.55)_56%,rgb(11_43_30/0.12)_78%,rgb(11_43_30/0.05)_100%)]"
          aria-hidden
        />
        <CourtLines kind="pitch" strokeWidth={1} className="draw-lines pointer-events-none absolute -left-24 -bottom-28 w-[680px] h-[408px] text-white/[0.08]" />

        <div className={cx('relative max-w-[1360px] mx-auto grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 lg:gap-10 items-end pt-8 pb-7 lg:pt-10 lg:pb-8', GUTTER)}>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-white/70 flex items-center gap-2">
              <Stripe /> {dateLine}
            </p>
            <h1 className="display mt-3 text-[44px] sm:text-[58px] lg:text-[66px] text-white">
              {greeting()},<br />
              <span className="text-lime">{currentUser.name.split(' ')[0]}</span>
            </h1>
            <p className="mt-3 text-[15px] text-white/80 max-w-lg">{summary}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="lime" size="md" icon={BellRing} onClick={() => setCurrentTab('reminders')}>
                Open follow-ups
              </Button>
              {canEdit && (
                <Button variant="onDark" size="md" icon={CreditCard} onClick={() => onOpenRecordPayment()}>
                  Record payment
                </Button>
              )}
            </div>
          </div>

          {fixture && fixtureSport && (
            // Opaque card over the photo: every line is white or lime on deep forest, nothing see-through
            <button
              onClick={() => onOpenProgram(fixture.p.id)}
              className="group relative overflow-hidden text-left bg-forest-950 ring-1 ring-white/15 hover:ring-lime/70 rounded-xl p-5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.7)] transition-[box-shadow]"
            >
              <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: fixtureSport.bright }} aria-hidden />

              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-lime inline-flex items-center gap-2">
                  {fixture.phase !== 'finished' && <span className="live-dot w-2 h-2 rounded-full bg-lime" aria-hidden />}
                  {fixture.phase === 'running' ? 'Running now' : fixture.phase === 'upcoming' ? 'Next up' : 'Latest programme'}
                </span>
                <SportTag sport={fixtureSport} variant="solid" />
              </div>

              {/* Fixture date tile and where the programme stands */}
              <div className="mt-4 flex items-center gap-4">
                <span className="inline-flex flex-col items-center rounded-lg bg-white px-3 py-2 text-center shrink-0">
                  <span className="text-[11px] font-bold tracking-[0.08em] text-zinc-500 leading-none">
                    {mon(fixture.p.startDate)}
                    {mon(fixture.p.startDate) !== mon(fixture.p.endDate) && `–${mon(fixture.p.endDate)}`} {fixture.p.endDate.slice(2, 4)}
                  </span>
                  <span className="score text-[28px] text-zinc-900 leading-none mt-1">
                    {dd(fixture.p.startDate)}–{dd(fixture.p.endDate)}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="inline-flex items-center h-7 px-3 rounded-full bg-lime text-forest-950 text-[13px] font-bold">{phaseLine(fixture.p, today)}</span>
                  <span className="block mt-1.5 text-[12px] text-white/80">
                    {daysBetween(fixture.p.startDate, fixture.p.endDate) + 1} days · {fixture.p.type}
                  </span>
                </span>
              </div>

              <p className="mt-4 text-[16px] font-semibold leading-snug text-white line-clamp-2">{fixture.p.name}</p>
              <p className="mt-1.5 flex items-start gap-1.5 text-[13px] text-white/80">
                <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-lime" aria-hidden />
                <span className="line-clamp-2">{venueOf(fixture.p.location)}</span>
              </p>

              <span className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[13px] font-semibold text-white">
                Open programme
                <ArrowRight className="w-4 h-4 text-lime transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </button>
          )}
        </div>

        {/* Academy at a glance: a ribbon along the foot of the hero */}
        <div className="relative border-t border-white/10 bg-forest-950/88 backdrop-blur-md">
          <div className={cx('max-w-[1360px] mx-auto grid grid-cols-2 lg:grid-cols-[minmax(0,170px)_minmax(0,190px)_minmax(0,1fr)]', GUTTER)}>
            {academyStats.map((s, i) => (
              <div key={s.label} className={cx('py-4 min-w-0', i === 1 && 'pl-5 border-l border-white/10')}>
                <p className="text-[12px] font-medium text-white/60">{s.label}</p>
                <p className="mt-1 flex items-baseline gap-2 min-w-0">
                  <span className="score text-[28px] text-white">{s.value}</span>
                  <span className="text-[12px] text-white/55 truncate">{s.sub}</span>
                </p>
              </div>
            ))}

            {/* One block per sport: glyph, squad size and how its fees stand */}
            <ul aria-label="Sports at the academy" className="col-span-2 lg:col-span-1 flex items-stretch overflow-x-auto no-scrollbar max-lg:border-t border-white/10 lg:border-l lg:ml-5">
              {academySports.map((g) => (
                <li key={g.sport.key} className="flex items-center gap-3 py-3.5 px-5 first:max-lg:pl-0 border-l first:border-l-0 border-white/10 min-w-[190px]">
                  <span className="w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0" style={{ backgroundColor: g.sport.bright, color: '#0b2b1e' }} aria-hidden>
                    <SportIcon sport={g.sport} className="w-5 h-5" strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-[13px] font-semibold text-white">{g.sport.label}</span>
                      <span className="num text-[12px] text-white/60">{g.athletes} athletes</span>
                    </span>
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-1 flex-1 rounded-full bg-white/10 overflow-hidden">
                        <span className="bar-sprint block h-full rounded-full" style={{ width: `${Math.min(100, g.rate)}%`, backgroundColor: g.sport.bright }} />
                      </span>
                      <span className="num text-[11px] font-semibold text-white/80">{g.rate}%</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="max-w-[1360px] mx-auto pt-9 space-y-10">
        {/* ============ Fee position: editorial heading, one featured figure, three supporting ============ */}
        <section aria-labelledby="fee-position">
          <SectionHeading
            variant="editorial"
            id="fee-position"
            kicker={programId === 'all' ? 'All programmes' : programs.find((p) => p.id === programId)?.name}
            title="Fee position"
            description="Billed fees against what has come in, what is late and what falls due next."
            actions={
              <>
                <Select value={programId} onChange={(e) => setProgramId(e.target.value)} className="w-full sm:w-60" aria-label="Programme">
                  <option value="all">All programmes</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
                <Select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="w-full sm:w-40" aria-label="Reporting period">
                  <option value={3}>Last 3 months</option>
                  <option value={6}>Last 6 months</option>
                  <option value={12}>Last 12 months</option>
                </Select>
              </>
            }
          />

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Featured: money collected */}
            <div className="lg:col-span-5 relative isolate overflow-hidden rounded-xl bg-forest-900 text-white p-6 flex flex-col">
              {/* Photo confined to the top-right corner and masked out before the figures and sport rows */}
              <div className="absolute -z-10 top-0 right-0 w-[46%] h-[44%] [mask-image:radial-gradient(130%_110%_at_100%_0%,black_30%,transparent_75%)]" aria-hidden>
                <img src={HERO_PHOTO} alt="" decoding="async" className="w-full h-full object-cover object-[55%_60%]" />
                <div className="absolute inset-0 bg-forest-900/45" />
              </div>
              <CourtLines kind="tennis" strokeWidth={1} className="draw-lines pointer-events-none absolute -right-24 -top-12 w-[380px] h-[228px] text-white/[0.07]" />
              <div className="relative flex items-center justify-between gap-3">
                <p className="text-[13px] font-medium text-white/70">Total collected</p>
                <button onClick={() => setCurrentTab('payments')} className="inline-flex items-center gap-1 text-xs font-semibold text-white/70 hover:text-lime transition-colors">
                  Payments <ArrowRight className="w-3 h-3" aria-hidden />
                </button>
              </div>
              <p className="relative score mt-2 text-[52px] sm:text-[60px] text-white">
                <CountUp value={a.collected} format={formatCurrency} />
              </p>
              <p className="relative mt-1 text-[13px] text-white/75">
                <span className="num font-semibold text-lime">{a.collectionRate}%</span> of {formatCurrency(a.billed)} billed ·{' '}
                <span className="num">{formatCompact(a.period.collected)}</span> in the {periodLabel}
              </p>

              {/* Collected by sport */}
              <ul className="relative mt-5 space-y-2.5" aria-label="Collected by sport">
                {scopedSports.map((g) => (
                  <li key={g.sport.key} className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-3">
                    <span className="w-[22px] h-[22px] rounded-full inline-flex items-center justify-center" style={{ backgroundColor: g.sport.bright, color: '#0b2b1e' }} aria-hidden>
                      <SportIcon sport={g.sport} className="w-3.5 h-3.5" strokeWidth={2.1} />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="font-semibold text-white truncate">{g.sport.label}</span>
                        <span className="num text-white/60 shrink-0">
                          {formatCompact(g.collected)} / {formatCompact(g.billed)}
                        </span>
                      </span>
                      <span className="mt-1 block h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <span className="bar-sprint block h-full rounded-full" style={{ width: `${Math.min(100, g.rate)}%`, backgroundColor: g.sport.bright }} />
                      </span>
                    </span>
                    <span className="num w-9 text-right text-[13px] font-semibold text-white">{g.rate}%</span>
                  </li>
                ))}
              </ul>

              <div className="relative mt-auto pt-6">
                <p className="mb-2 text-[11px] font-medium text-white/55">Where the billed amount stands</p>
                <div className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-white/10" role="img" aria-label={split.map((s) => `${s.label} ${formatCurrency(s.value)}`).join(', ')}>
                  {split.map((s) =>
                    s.value > 0 ? <span key={s.label} className={cx('bar-sprint h-full', s.bar)} style={{ width: `${(s.value / Math.max(1, a.billed)) * 100}%` }} /> : null
                  )}
                </div>
                <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2.5">
                  {split.map((s) => (
                    <div key={s.label} className="min-w-0">
                      <dt className="flex items-center gap-1.5 text-[11px] font-medium text-white/60">
                        <span className={cx('w-2 h-2 rounded-full shrink-0', s.bar)} aria-hidden />
                        {s.label}
                      </dt>
                      <dd className="num mt-0.5 text-[13px] font-semibold text-white">{formatCompact(s.value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* Supporting figures: one panel, divided */}
            <div className="lg:col-span-7 flex flex-col bg-white rounded-xl shadow-card overflow-hidden">
              <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200">
              <KpiCard
                label="Outstanding"
                court="badminton"
                sports={outstandingBySport}
                formatAmount={formatCompact}
                value={<CountUp value={a.outstanding} format={formatCurrency} />}
                meta={`${a.studentsOwing} of ${a.totalStudents} students owe`}
                footer={
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Part paid · {a.partialStudents}</dt>
                      <dd className="num font-semibold text-zinc-900">{formatCompact(a.partialAmount)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Not started · {a.unpaidStudents}</dt>
                      <dd className="num font-semibold text-zinc-900">{formatCompact(a.unpaidAmount)}</dd>
                    </div>
                  </dl>
                }
                action={{ label: 'Students', onClick: () => setCurrentTab('students') }}
              />
              <KpiCard
                label="Overdue"
                court="pitch"
                sports={overdueBySport}
                formatAmount={formatCompact}
                tone={a.overdueAmount > 0 ? 'danger' : 'default'}
                value={<CountUp value={a.overdueAmount} format={formatCurrency} />}
                meta={a.overdueCount > 0 ? `${a.overdueCount} instalments past due` : 'Every past instalment is paid'}
                footer={
                  a.overdueCount > 0 && (
                    <p className="text-xs text-zinc-500">
                      Oldest: <span className="font-semibold text-zinc-900">{a.queue[0]?.reminder.studentName}</span>, {a.queue[0]?.reminder.daysRemainingOrOverdue} days
                    </p>
                  )
                }
                action={{ label: 'Follow up', onClick: () => setCurrentTab('reminders') }}
              />
              <KpiCard
                label="Expected"
                court="tennis"
                sports={expectedBySport}
                formatAmount={formatCompact}
                value={<CountUp value={a.dueTodayAmount + a.upcomingAmount} format={formatCurrency} />}
                meta={`Today and next 30 days · ${a.dueTodayCount + a.upcomingCount} instalments`}
                footer={
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Today · {a.dueTodayCount}</dt>
                      <dd className="num font-semibold text-zinc-900">{formatCompact(a.dueTodayAmount)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Next 30 days · {a.upcomingCount}</dt>
                      <dd className="num font-semibold text-zinc-900">{formatCompact(a.upcomingAmount)}</dd>
                    </div>
                    {nextDue && (
                      <div className="flex justify-between gap-2 pt-1.5 border-t border-zinc-100">
                        <dt className="text-zinc-500">Next · {formatDate(nextDue.dueDate).slice(0, 6)}</dt>
                        <dd className="num font-semibold text-zinc-900">
                          {formatCompact(nextDueGroup.reduce((s, i) => s + (i.amount - (i.paidAmount || 0)), 0))}
                        </dd>
                      </div>
                    )}
                  </dl>
                }
                action={{ label: 'Schedule', onClick: () => setCurrentTab('installments') }}
              />
              </div>

              {/* Overdue by age: how late the late money is */}
              <div className="mt-auto border-t border-zinc-200 bg-zinc-50/70 px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="text-[13px] font-semibold text-zinc-900">Overdue by age</p>
                  <p className="text-xs text-zinc-500">
                    {lateIns.length > 0 ? (
                      <>
                        {lateIns.length} instalments · oldest <span className="num font-semibold text-red-700">{oldestLate} days</span> late
                      </>
                    ) : (
                      'Nothing is late'
                    )}
                  </p>
                </div>
                {lateTotal > 0 && (
                  <div className="mt-2.5 flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-zinc-200" role="img" aria-label={ageing.map((b) => `${b.label} ${formatCurrency(b.amount)}`).join(', ')}>
                    {ageing.map((b) => (b.amount > 0 ? <span key={b.label} className={cx('bar-sprint h-full', b.bar)} style={{ width: `${(b.amount / lateTotal) * 100}%` }} /> : null))}
                  </div>
                )}
                <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3">
                  {ageing.map((b) => (
                    <div key={b.label} className="min-w-0">
                      <dt className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                        <span className={cx('w-2 h-2 rounded-full shrink-0', b.bar)} aria-hidden />
                        {b.label}
                      </dt>
                      <dd className={cx('num mt-0.5 text-[15px] font-semibold', b.amount > 0 ? 'text-zinc-900' : 'text-zinc-400')}>{formatCompact(b.amount)}</dd>
                      <dd className="text-[11px] text-zinc-500">
                        {b.count} instalment{b.count === 1 ? '' : 's'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* ============ Analytics: wide chart on white, method mix on sage ============ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Section
            surface="white"
            className="lg:col-span-8"
            title="Collections by month"
            description={`Money received each month, ${periodLabel}`}
            action={
              <div className="text-right">
                <p className="score text-[24px] text-zinc-900">{formatCurrency(a.period.collected)}</p>
                <p className={cx('text-xs mt-0.5', a.period.change === null ? 'text-zinc-500' : a.period.change >= 0 ? 'text-emerald-700' : 'text-red-700')}>{comparison}</p>
              </div>
            }
          >
            <MonthlyCollectionsChart data={a.monthly} height={180} />
          </Section>

          <Section surface="sage" className="lg:col-span-4" title="How families pay" description={`${a.period.count} payments, ${periodLabel}`}>
            {a.period.count === 0 ? <EmptyState title="No payments in this period" className="py-8" /> : <MethodBreakdown methods={a.methods} />}
          </Section>
        </div>

        {/* ============ Needs attention: compact heading, neutral table ============ */}
        <section aria-labelledby="needs-attention">
          <SectionHeading
            id="needs-attention"
            title="Needs attention"
            badge={queueCounts.overdue > 0 ? <CountBadge tone="red">{queueCounts.overdue} overdue</CountBadge> : <CountBadge>{queueCounts.all}</CountBadge>}
            description="Instalments due or overdue, most urgent first."
            actions={
              <>
                <SegmentedTabs
                  label="Filter the follow-up queue"
                  value={queueFilter}
                  onChange={(id) => setQueueFilter(id as QueueFilter)}
                  items={[
                    { id: 'all', label: 'All', count: queueCounts.all },
                    { id: 'overdue', label: 'Overdue', count: queueCounts.overdue },
                    { id: 'today', label: 'Today', count: queueCounts.today },
                    { id: 'upcoming', label: 'Upcoming', count: queueCounts.upcoming },
                  ]}
                />
                <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => setCurrentTab('reminders')}>
                  Follow-ups
                </Button>
              </>
            }
          />

          <div className="mt-4 bg-white rounded-xl shadow-card overflow-hidden">
            {queue.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="Nothing needs attention" description="No instalment in this view is due or overdue." />
            ) : (
              <>
                <div className="hidden lg:grid grid-cols-[minmax(0,1fr)_130px_120px_120px_210px] gap-5 px-5 h-10 items-center border-b border-zinc-200 bg-zinc-50/70 text-[12px] font-medium text-zinc-500">
                  <span>Student and instalment</span>
                  <span>Due</span>
                  <span>Status</span>
                  <span className="text-right">Amount</span>
                  <span className="text-right sr-only">Actions</span>
                </div>
                <ul className="divide-y divide-zinc-100">
                  {queue.slice(0, QUEUE_ROWS).map((q) => {
                    const r = q.reminder;
                    const p = priorityStyle[q.priority];
                    return (
                      <li key={r.id} className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_130px_120px_120px_210px] gap-x-5 gap-y-2 items-center px-5 py-3 hover:bg-zinc-50/80 transition-colors">
                        <span className={cx('absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full', p.bar)} aria-hidden />
                        <button onClick={() => onSelectStudent(r.studentId)} className="flex items-center gap-3 min-w-0 text-left group">
                          <Avatar name={r.studentName} sport={sportOf.get(r.studentId)} size="md" />
                          <span className="min-w-0">
                            <span className="block text-[14px] font-semibold text-zinc-900 truncate group-hover:underline underline-offset-2">{r.studentName}</span>
                            <span className="mt-0.5 flex items-center gap-2 min-w-0 text-xs text-zinc-500">
                              {sportOf.get(r.studentId) && <SportTag sport={sportMeta(sportOf.get(r.studentId))} className="text-[10px] shrink-0" />}
                              <span className="truncate">
                                {r.installmentName} · {r.programName}
                              </span>
                            </span>
                            <span className="sr-only">Priority: {p.label}.</span>
                          </span>
                        </button>
                        <div className="text-[13px] flex lg:block gap-2">
                          <span className="text-zinc-800">{formatDate(r.dueDate)}</span>
                          <span className={cx('block text-xs', r.status === 'Overdue' ? 'text-red-700 font-medium' : r.status === 'Due Today' ? 'text-amber-700' : 'text-zinc-500')}>
                            {relativeDue(r.dueDate)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={r.status} />
                          {r.reminderCount > 0 && <span className="text-[11px] text-zinc-500 lg:hidden">{r.reminderCount}× reminded</span>}
                        </div>
                        <p className="num text-[15px] font-bold text-zinc-900 lg:text-right">{formatCurrency(r.amountDue)}</p>
                        <div className="flex items-center gap-1.5 lg:justify-end">
                          {canEdit && (
                            <>
                              <Button size="xs" icon={MessageCircle} title={r.reminderCount ? `${r.reminderCount}× reminded already` : undefined} onClick={() => setCompose({ id: q.reminder.id, channel: 'whatsapp' })}>
                                Remind
                              </Button>
                              <Button size="xs" variant="dark" onClick={() => onOpenRecordPayment(r.studentId)}>
                                Record
                              </Button>
                            </>
                          )}
                          <ActionMenu
                            label={`More actions for ${r.studentName}`}
                            items={[
                              { label: 'View student', icon: User, onSelect: () => onSelectStudent(r.studentId) },
                              {
                                label: q.invoiceId ? 'View invoice' : 'No invoice yet',
                                icon: FileText,
                                disabled: !q.invoiceId,
                                hint: 'A final invoice is issued when the programme ends',
                                onSelect: () => q.invoiceId && onSelectInvoice(q.invoiceId),
                              },
                              ...(canEdit ? [{ label: 'Send email reminder', icon: Mail, onSelect: () => setCompose({ id: q.reminder.id, channel: 'email' }) }] : []),
                            ]}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {queue.length > QUEUE_ROWS && (
                  <button
                    onClick={() => setCurrentTab('reminders')}
                    className="w-full flex items-center justify-between px-5 h-11 border-t border-zinc-100 text-[13px] font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 transition-colors"
                  >
                    <span>
                      {queue.length - QUEUE_ROWS} more in the follow-up workspace
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* ============ On the calendar: a sage band with programme cards and the payments feed ============ */}
      <section aria-labelledby="on-the-calendar" className={cx('mt-12 bg-sage -mb-24 lg:-mb-12 pt-10 pb-28 lg:pb-14', BLEED)}>
        <div className={cx('max-w-[1360px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-x-10 gap-y-10', GUTTER)}>
          <div className="xl:col-span-8 min-w-0">
            <SectionHeading
              variant="featured"
              id="on-the-calendar"
              kicker="Programmes and events"
              title="On the calendar"
              description="What is running, what starts next and how each squad's fees stand."
              actions={
                <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => setCurrentTab('programs')}>
                  All programmes
                </Button>
              }
            />

            {calendar.length === 0 ? (
              <EmptyState title="No programmes yet" className="mt-4 bg-white rounded-xl" />
            ) : (
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {calendar.slice(0, 3).map((c, i) => {
                  const featured = i === 0;
                  return (
                    <button
                      key={c.p.id}
                      onClick={() => onOpenProgram(c.p.id)}
                      className={cx(
                        'group text-left bg-white rounded-xl overflow-hidden shadow-card hover:shadow-hover transition-shadow',
                        featured && 'sm:col-span-2 sm:grid sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]'
                      )}
                    >
                      <SportBanner sport={c.sport} width={featured ? 900 : 600} scrim="soft" className={featured ? 'h-44 sm:h-full sm:min-h-[220px]' : 'h-36'}>
                        <div className="h-full flex flex-col justify-between p-3.5">
                          <DateBlock start={c.p.startDate} end={c.p.endDate} className="self-start" />
                          <div className="flex items-center gap-2">
                            <SportTag sport={c.sport} variant="solid" />
                            <span className="text-[11px] font-medium text-white/85">{c.p.type}</span>
                          </div>
                        </div>
                      </SportBanner>

                      <div className={cx('p-4 flex flex-col', featured && 'sm:p-5')}>
                        <p className={cx('text-[12px] font-semibold inline-flex items-center gap-1.5', c.phase === 'running' ? 'text-forest-600' : c.phase === 'upcoming' ? 'text-amber-700' : 'text-zinc-500')}>
                          {c.phase !== 'finished' && <span className={cx('w-1.5 h-1.5 rounded-full', c.phase === 'running' ? 'bg-forest-600' : 'bg-amber-500')} aria-hidden />}
                          {phaseLine(c.p, today)}
                        </p>
                        <p className={cx('mt-1.5 font-semibold leading-snug text-zinc-900 line-clamp-2', featured ? 'text-[18px]' : 'text-[15px]')}>{c.p.name}</p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500 min-w-0">
                          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden />
                          <span className="truncate">{venueOf(c.p.location)}</span>
                        </p>

                        <div className="mt-4 space-y-3 text-xs">
                          {featured && (
                            <div>
                              <div className="flex justify-between mb-1.5 text-zinc-500">
                                <span>Squad</span>
                                <span className="num font-semibold text-zinc-900">
                                  {c.squad} <span className="font-normal text-zinc-500">/ {c.p.maxParticipants}</span>
                                </span>
                              </div>
                              <SquadSheet filled={c.squad} total={c.p.maxParticipants} color={c.sport.color} />
                            </div>
                          )}
                          <div>
                            <div className="flex justify-between mb-1.5 text-zinc-500">
                              <span>
                                Collected{!featured && <> · {c.squad} athletes</>}
                              </span>
                              <span className="num font-semibold text-zinc-900">
                                {formatCompact(c.collected)} <span className="font-normal text-zinc-500">/ {formatCompact(c.billed)}</span>
                              </span>
                            </div>
                            <Progress value={c.rate} tone={c.rate >= 100 ? 'green' : 'accent'} label={`${c.p.name} collection rate`} />
                          </div>
                          {c.overdue > 0 && (
                            <p className="text-red-700">
                              <span className="num font-semibold">{formatCompact(c.overdue)}</span> overdue
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payments feed, straight on the band */}
          <div className="xl:col-span-4 min-w-0">
            <SectionHeading
              title="Latest payments"
              description="Money in, newest first"
              actions={
                <Button size="sm" variant="ghost" iconRight={ArrowRight} onClick={() => setCurrentTab('payments')}>
                  All
                </Button>
              }
            />
            {a.latest.length === 0 ? (
              <EmptyState icon={CreditCard} title="No payments yet" />
            ) : (
              <ul className="mt-3 divide-y divide-sage-line">
                {a.latest.slice(0, 6).map(({ payment: p, receipt }) => (
                  <li key={p.id} className="flex items-center gap-3 py-3">
                    <Avatar name={p.studentName} sport={sportOf.get(p.studentId)} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-zinc-900 truncate">{p.studentName}</p>
                      <p className="text-xs text-zinc-600 truncate">
                        {shortMode(p.paymentMode)} · {formatDate(p.paymentDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="num text-[14px] font-bold text-emerald-700">+{formatCurrency(p.amount)}</p>
                      {receipt ? (
                        <button onClick={() => onSelectReceipt(receipt.id)} className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-600 hover:text-zinc-900 hover:underline">
                          <Receipt className="w-3 h-3" aria-hidden /> {receipt.receiptNumber}
                        </button>
                      ) : (
                        <span className="text-[11px] text-zinc-500">No receipt</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {compose && <SendMessageDialog reminderId={compose.id} channel={compose.channel} onClose={() => setCompose(null)} />}
    </div>
  );
};
