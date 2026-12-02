import React from 'react';
import { ArrowRight, CalendarDays, MapPin, Pencil, Phone, UserPlus } from 'lucide-react';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Program } from '../../types';
import { AgeBadge, Avatar, Button, EmptyState, Progress, SportBanner, SportTag, SquadSheet, cx } from '../ui';
import { formatCompact, formatCurrency, formatDate, todayISO } from '../../utils/formatters';
import { programSport } from '../../utils/sports';

interface ProgramDetailDrawerProps {
  programId: string | null;
  onClose: () => void;
  onEdit: (program: Program) => void;
  onSelectStudent: (studentId: string) => void;
  onEnroll: () => void;
  onViewStudents: (programId: string) => void;
}

/** Everything about one programme: dates, fee, seats, money and its students. */
export const ProgramDetailDrawer: React.FC<ProgramDetailDrawerProps> = ({ programId, onClose, onEdit, onSelectStudent, onEnroll, onViewStudents }) => {
  const { programs, students, payments, installments } = useApp();
  const { canEdit } = useAuth();
  const program = programs.find((p) => p.id === programId);
  if (!programId || !program) return null;

  const today = todayISO();
  const enrolled = students.filter((s) => s.programId === program.id);
  const paidBy = (id: string) => payments.filter((p) => p.studentId === id).reduce((s, p) => s + p.amount, 0);
  const billed = enrolled.reduce((s, x) => s + x.totalProgramFee, 0);
  const collected = payments.filter((p) => p.programId === program.id).reduce((s, p) => s + p.amount, 0);
  const overdue = installments
    .filter((i) => i.programId === program.id && i.dueDate < today)
    .reduce((s, i) => s + Math.max(0, i.amount - (i.paidAmount || 0)), 0);
  const rate = billed > 0 ? Math.round((collected / billed) * 100) : 0;
  const seats = program.maxParticipants > 0 ? Math.round((enrolled.length / program.maxParticipants) * 100) : 0;
  const days = Math.max(1, Math.round((new Date(program.endDate).getTime() - new Date(program.startDate).getTime()) / 86400000) + 1);

  const sport = programSport(program, students);

  const planMix = Object.entries(
    enrolled.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.paymentPlan]: (acc[s.paymentPlan] || 0) + 1 }), {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={program.name}
      subtitle={`${program.type} · ${days} days`}
      maxWidth="3xl"
      footer={
        <>
          <Button variant="ghost" iconRight={ArrowRight} onClick={() => onViewStudents(program.id)} className="mr-auto">
            Open in Students
          </Button>
          {canEdit && (
            <>
              <Button icon={Pencil} onClick={() => onEdit(program)}>
                Edit programme
              </Button>
              <Button variant="primary" icon={UserPlus} onClick={onEnroll}>
                Enroll student
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <SportBanner sport={sport} width={1000} className="-mx-6 -mt-5 h-40" scrim="soft">
          <div className="h-full flex items-end justify-between gap-3 px-6 pb-4">
            <div className="flex items-center gap-2">
              <SportTag sport={sport} variant="solid" />
              <StatusBadge status={program.status} />
            </div>
            <span className="eyebrow text-white/85">{program.type}</span>
          </div>
        </SportBanner>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-zinc-600">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-zinc-500" aria-hidden />
            {formatDate(program.startDate)} – {formatDate(program.endDate)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-zinc-500" aria-hidden />
            {program.location}
          </span>
          {program.coordinatorName && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-zinc-500" aria-hidden />
              {program.coordinatorName} {program.coordinatorPhone}
            </span>
          )}
        </div>

        {program.description && <p className="text-sm text-zinc-600 leading-relaxed">{program.description}</p>}

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden bg-zinc-200 border-y-2 border-zinc-900">
          {[
            { label: 'Fee per student', value: formatCurrency(program.totalFee) },
            { label: 'Billed', value: formatCompact(billed) },
            { label: 'Collected', value: formatCompact(collected) },
            { label: 'Overdue', value: formatCompact(overdue), danger: overdue > 0 },
          ].map((m) => (
            <div key={m.label} className="bg-white px-4 py-3 first:pl-0">
              <dt className="eyebrow text-[10px] text-zinc-500">{m.label}</dt>
              <dd className={cx('score mt-2 text-[26px]', m.danger ? 'text-red-700' : 'text-zinc-900')}>{m.value}</dd>
            </div>
          ))}
        </dl>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex justify-between text-[13px] mb-1.5">
              <span className="text-zinc-500">Collected</span>
              <span className="num text-zinc-900">{rate}%</span>
            </div>
            <Progress value={rate} tone="accent" label="Collection rate" />
          </div>
          <div>
            <div className="flex justify-between text-[13px] mb-1.5">
              <span className="text-zinc-500">Squad · {seats}% of places</span>
              <span className="num text-zinc-900">
                {enrolled.length} / {program.maxParticipants}
              </span>
            </div>
            <SquadSheet filled={enrolled.length} total={program.maxParticipants} color={sport.color} />
          </div>
        </div>

        {planMix.length > 0 && (
          <div>
            <h3 className="eyebrow text-zinc-900 mb-2.5">Fee plans in use</h3>
            <div className="flex flex-wrap gap-2">
              {planMix.map(([plan, n]) => (
                <span key={plan} className="inline-flex items-center gap-2 h-7 px-2.5 rounded-lg bg-zinc-100 text-xs font-medium text-zinc-700">
                  {plan} <span className="num text-zinc-500">{n}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <h3 className="eyebrow text-zinc-900 mb-2.5">Squad list · {enrolled.length}</h3>
          {enrolled.length === 0 ? (
            <EmptyState title="No students yet" className="bg-zinc-50 py-8" />
          ) : (
            <ul className="border-t-2 border-zinc-900">
              {enrolled.map((s) => {
                const bal = Math.max(0, s.totalProgramFee - paidBy(s.id));
                return (
                  <li key={s.id}>
                    <button
                      onClick={() => onSelectStudent(s.id)}
                      className="w-full flex items-center gap-3 py-2.5 border-b border-zinc-200 hover:bg-zinc-50 text-left transition-colors"
                    >
                      <Avatar name={s.fullName} sport={s.sport} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-zinc-900 truncate">{s.fullName}</span>
                        <span className="block text-xs text-zinc-500 truncate">{s.paymentPlan}</span>
                      </span>
                      <AgeBadge dob={s.dateOfBirth} />
                      {bal === 0 ? <StatusBadge status="Paid" /> : <span className="num text-[13px] font-bold text-zinc-900 w-28 text-right">{formatCurrency(bal)} due</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
};
