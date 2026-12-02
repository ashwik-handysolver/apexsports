import React, { useMemo, useState } from 'react';
import { CheckCircle2, Mail, MessageCircle, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dbStore } from '../../services/dbStore';
import { Avatar, Button, Card, CountUp, EmptyState, PageHeader, SegmentedTabs, Select, Stat, cx } from '../ui';
import { formatCompact, formatCurrency, formatDate, relativeDue, timeAgo } from '../../utils/formatters';
import { priorityOf } from '../../services/analytics';
import { StatusBadge } from '../common/StatusBadge';
import { SendMessageDialog } from '../common/SendMessageDialog';

const priorityBar = { critical: 'bg-red-600', high: 'bg-red-400', medium: 'bg-amber-500', today: 'bg-amber-500', upcoming: 'bg-zinc-300' } as const;
const priorityLabel = { critical: 'Critical, 60+ days', high: 'High, 30+ days', medium: 'Medium', today: 'Due today', upcoming: 'Upcoming' } as const;

interface RemindersViewProps {
  onSelectStudent: (studentId: string) => void;
  onOpenRecordPayment?: (studentId: string) => void;
}

type Filter = 'overdue' | 'today' | 'upcoming' | 'all';
type Channel = 'WhatsApp' | 'Email';

export const RemindersView: React.FC<RemindersViewProps> = ({ onSelectStudent, onOpenRecordPayment }) => {
  const { reminders, addToast, refreshData, students } = useApp();
  const sportOf = React.useMemo(() => new Map(students.map((s) => [s.id, s.sport])), [students]);
  const { canEdit } = useAuth();
  const [filter, setFilter] = useState<Filter>('overdue');
  const [channel, setChannel] = useState<Channel>('WhatsApp');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Reminders being sent through the template popup: one, or several in turn
  const [compose, setCompose] = useState<{ ids: string[]; index: number; channel: 'whatsapp' | 'email' } | null>(null);

  const open = reminders.filter((r) => r.status !== 'Fully Paid');
  const byStatus = {
    overdue: open.filter((r) => r.status === 'Overdue'),
    today: open.filter((r) => r.status === 'Due Today'),
    upcoming: open.filter((r) => r.status === 'Upcoming'),
    all: open,
  };
  const list = useMemo(
    () => [...byStatus[filter]].sort((a, b) => b.daysRemainingOrOverdue - a.daysRemainingOrOverdue),
    [reminders, filter]
  );

  const sum = (rs: typeof open) => rs.reduce((s, r) => s + r.amountDue, 0);

  /**
   * Opens the send popup for each reminder in turn. Browsers allow one new tab per click,
   * so each WhatsApp chat or Gmail draft is opened by its own Send click.
   */
  const startSending = (ids: string[], ch: Channel) => {
    if (ids.length === 0) return;
    setCompose({ ids, index: 0, channel: ch === 'WhatsApp' ? 'whatsapp' : 'email' });
  };

  const next = () =>
    setCompose((c) => {
      if (!c) return c;
      if (c.index + 1 < c.ids.length) return { ...c, index: c.index + 1 };
      if (c.ids.length > 1) addToast('success', 'All done', `Went through ${c.ids.length} reminders.`);
      setSelected(new Set());
      return null;
    });

  const allSelected = list.length > 0 && list.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(list.map((r) => r.id)));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Overview · collections desk"
        title="Follow-ups"
        description="Instalments that are due or overdue, with the reminders already sent to each family."
        actions={
          canEdit && (
            <>
              <Select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className="w-36">
                <option value="WhatsApp">WhatsApp</option>
                <option value="Email">Email</option>
              </Select>
              <Button
                variant="primary"
                icon={Send}
                disabled={byStatus.overdue.length === 0}
                onClick={() => startSending([...byStatus.overdue].sort((a, b) => b.daysRemainingOrOverdue - a.daysRemainingOrOverdue).map((r) => r.id), channel)}
              >
                Remind all overdue
              </Button>
            </>
          )
        }
      />

      <Card className="overflow-hidden">
        <div className="grid grid-cols-3 gap-px bg-zinc-100">
          <Stat
            label="Overdue"
            value={<CountUp value={sum(byStatus.overdue)} format={formatCompact} />}
            tone={byStatus.overdue.length ? 'red' : 'default'}
            sub={`${byStatus.overdue.length} installments`}
            onClick={() => setFilter('overdue')}
          />
          <Stat label="Due today" value={<CountUp value={sum(byStatus.today)} format={formatCompact} />} sub={`${byStatus.today.length} installments`} onClick={() => setFilter('today')} />
          <Stat label="Coming up" value={<CountUp value={sum(byStatus.upcoming)} format={formatCompact} />} sub={`${byStatus.upcoming.length} installments`} onClick={() => setFilter('upcoming')} />
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <SegmentedTabs
          value={filter}
          onChange={(id) => {
            setFilter(id as Filter);
            setSelected(new Set());
          }}
          items={[
            { id: 'overdue', label: 'Overdue', count: byStatus.overdue.length },
            { id: 'today', label: 'Due today', count: byStatus.today.length },
            { id: 'upcoming', label: 'Coming up', count: byStatus.upcoming.length },
            { id: 'all', label: 'All', count: byStatus.all.length },
          ]}
        />
        {selected.size > 0 && canEdit && (
          <div className="flex items-center gap-2 h-8 pl-3 pr-1 rounded-lg bg-ink text-white text-[13px] animate-pop-in">
            <span className="num">{selected.size} selected</span>
            <button
              onClick={() => startSending(list.filter((r) => selected.has(r.id)).map((r) => r.id), channel)}
              className="h-6 px-2 rounded-md bg-accent text-accent-fg font-semibold hover:bg-accent-hover"
            >
              Send {channel}
            </button>
          </div>
        )}
      </div>

      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Nothing to chase here" />
        ) : (
          <>
            {canEdit && (
              <div className="flex items-center gap-3 px-5 h-9 border-b border-zinc-200/80 text-xs text-zinc-500">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-3.5 h-3.5 accent-zinc-900" aria-label="Select all" />
                <span>Student</span>
              </div>
            )}
            <ul>
              {list.map((r) => {
                const late = r.status === 'Overdue';
                const pr = priorityOf(r);
                return (
                  <li
                    key={r.id}
                    className={cx(
                      'relative flex flex-wrap md:flex-nowrap items-center gap-3 px-5 py-3 border-b border-zinc-100 last:border-0 transition-colors',
                      selected.has(r.id) ? 'bg-zinc-50' : 'hover:bg-zinc-50/60'
                    )}
                  >
                    <span className={cx('absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full', priorityBar[pr])} title={priorityLabel[pr]} aria-hidden />
                    {canEdit && (
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={() => toggle(r.id)}
                        className="w-3.5 h-3.5 accent-zinc-900"
                        aria-label={`Select ${r.studentName}`}
                      />
                    )}
                    <button onClick={() => onSelectStudent(r.studentId)} className="flex items-center gap-3 min-w-0 flex-1 text-left">
                      <Avatar name={r.studentName} sport={sportOf.get(r.studentId)} size="md" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-zinc-900 truncate">{r.studentName}</p>
                        <p className="text-xs text-zinc-500 truncate">
                          {r.installmentName} · {r.programName}
                        </p>
                        <p className="text-xs text-zinc-500 truncate">
                          Parent {r.parentName} · <span className="num">{r.parentPhone}</span>
                        </p>
                        <span className="sr-only">Priority: {priorityLabel[pr]}</span>
                      </div>
                    </button>
                    <div className="hidden md:block w-28">
                      <StatusBadge status={r.status} />
                      <p className="text-xs text-zinc-500 mt-1">{formatDate(r.dueDate)}</p>
                    </div>
                    <div className="w-32 text-right">
                      <p className="num text-[13px] font-medium text-zinc-900">{formatCurrency(r.amountDue)}</p>
                      <p className={cx('text-xs', late ? 'text-red-700 font-medium' : r.status === 'Due Today' ? 'text-amber-700' : 'text-zinc-500')}>
                        {relativeDue(r.dueDate)}
                      </p>
                    </div>
                    <div className="w-32 text-xs text-zinc-500 hidden lg:block">
                      {r.reminderCount > 0 ? (
                        <>
                          Reminded {r.reminderCount}×
                          <span className="block text-zinc-500">last {timeAgo(r.lastReminderSentAt)}</span>
                        </>
                      ) : (
                        <span className="text-zinc-500">Not reminded yet</span>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <Button size="xs" icon={MessageCircle} onClick={() => setCompose({ ids: [r.id], index: 0, channel: 'whatsapp' })}>
                          WhatsApp
                        </Button>
                        <Button size="xs" icon={Mail} onClick={() => setCompose({ ids: [r.id], index: 0, channel: 'email' })} aria-label="Send email reminder">
                          <span className="hidden sm:inline">Email</span>
                        </Button>
                        {onOpenRecordPayment && (
                          <Button size="xs" variant="primary" onClick={() => onOpenRecordPayment(r.studentId)}>
                            Record
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      {compose && (
        <SendMessageDialog
          key={compose.ids[compose.index]}
          reminderId={compose.ids[compose.index]}
          channel={compose.channel}
          onClose={() => setCompose(null)}
          queue={compose.ids.length > 1 ? { position: compose.index + 1, total: compose.ids.length, onNext: next } : undefined}
        />
      )}
    </div>
  );
};
