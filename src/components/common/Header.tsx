import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, CreditCard, Menu, Search, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Avatar, Button, cx } from '../ui';
import { navGroups } from './Sidebar';
import { formatCurrency, relativeDue } from '../../utils/formatters';

interface HeaderProps {
  onToggleSidebar: () => void;
  onOpenRecordPayment: () => void;
  onOpenEnrollStudent: () => void;
  onOpenSearch: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar, onOpenRecordPayment, onOpenEnrollStudent, onOpenSearch }) => {
  const { currentTab, reminders, setCurrentTab, selectedStudentId, students, setSelectedStudentId } = useApp();
  const { canEdit } = useAuth();
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  const group = navGroups.find((g) => g.items.some((i) => i.id === currentTab));
  const item = group?.items.find((i) => i.id === currentTab);
  const student = currentTab === 'students' && selectedStudentId ? students.find((s) => s.id === selectedStudentId) : null;

  const alerts = reminders
    .filter((r) => r.status === 'Overdue' || r.status === 'Due Today')
    .sort((a, b) => b.daysRemainingOrOverdue - a.daysRemainingOrOverdue);
  const overdueTotal = alerts.reduce((s, r) => s + r.amountDue, 0);

  useEffect(() => {
    if (!bellOpen) return;
    const onDown = (e: MouseEvent) => bellRef.current && !bellRef.current.contains(e.target as Node) && setBellOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setBellOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [bellOpen]);

  return (
    <header className="relative isolate h-14 flex items-center gap-2 px-4 sm:px-6 lg:px-8 text-white bg-[rgb(9_33_24/0.94)] backdrop-blur-xl backdrop-saturate-150 border-b border-white/10">
      {/*
       * Deep forest glass, the same tone as the sidebar's top row so the two read as one frame.
       * The sports hint is a faint strip of small icons, fading out behind the controls on the right.
       * Clipped in its own layer so the bell's dropdown can hang below.
       */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <div className="sport-strip absolute inset-0 [mask-image:linear-gradient(90deg,transparent_0%,black_18%,black_55%,transparent_80%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(255_255_255/0.05)_0%,transparent_70%)]" />
      </div>

      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label="Open navigation"
        className="-ml-2 lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors"
      >
        <Menu className="w-4 h-4" aria-hidden />
      </button>

      <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0 eyebrow text-[11px] whitespace-nowrap">
        <span className="text-white/60 hidden sm:inline">{group?.label}</span>
        <span className="text-white/35 hidden sm:inline" aria-hidden>
          /
        </span>
        {student ? (
          <>
            <button onClick={() => setSelectedStudentId(null)} className="uppercase tracking-[0.08em] text-white/60 hover:text-white hidden sm:inline">
              {item?.label}
            </button>
            <span className="text-white/35 hidden sm:inline" aria-hidden>
              /
            </span>
            <span className="text-white truncate" aria-current="page">
              {student.fullName}
            </span>
          </>
        ) : (
          <span className="text-white truncate" aria-current="page">
            {item?.label}
          </span>
        )}
      </nav>

      <div className="flex-1" />

      <button
        onClick={onOpenSearch}
        className="hidden lg:flex items-center gap-2 h-9 w-56 xl:w-72 px-3 rounded-lg bg-white/[0.08] text-[13px] text-white/70 ring-1 ring-inset ring-white/15 hover:bg-white/[0.14] hover:text-white transition-colors"
      >
        <Search className="w-3.5 h-3.5" aria-hidden />
        <span className="flex-1 text-left truncate whitespace-nowrap">Search students, invoices…</span>
        <kbd className="h-[18px] px-1.5 rounded-sm bg-white/10 font-mono text-[10.5px] text-white/65 inline-flex items-center">Ctrl K</kbd>
      </button>
      <button
        type="button"
        onClick={onOpenSearch}
        aria-label="Search"
        className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors"
      >
        <Search className="w-4 h-4" aria-hidden />
      </button>

      {/* Notifications */}
      <div className="relative" ref={bellRef}>
        <button
          onClick={() => setBellOpen((v) => !v)}
          aria-label={`Notifications: ${alerts.length} payments need attention`}
          aria-haspopup="dialog"
          aria-expanded={bellOpen}
          className="relative w-9 h-9 inline-flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        >
          <Bell className="w-4 h-4" aria-hidden />
          {alerts.length > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-forest-900" aria-hidden />}
        </button>
        {bellOpen && (
          <div role="dialog" aria-label="Payments needing attention" className="absolute right-0 top-full mt-1.5 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl bg-white text-zinc-900 shadow-pop animate-pop-in overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-100">
              <p className="display text-[17px] text-zinc-900">Needs attention</p>
              <p className="text-xs text-zinc-500 mt-0.5">
                {alerts.length ? (
                  <>
                    {alerts.length} payments · <span className="num">{formatCurrency(overdueTotal)}</span> due or overdue
                  </>
                ) : (
                  'Nothing is overdue or due today.'
                )}
              </p>
            </div>
            <ul className="max-h-72 overflow-y-auto scrollbar-thin">
              {alerts.slice(0, 6).map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() => {
                      setBellOpen(false);
                      setSelectedStudentId(r.studentId);
                      setCurrentTab('students');
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50 text-left"
                  >
                    <Avatar name={r.studentName} sport={students.find((s) => s.id === r.studentId)?.sport} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-zinc-900 truncate">{r.studentName}</p>
                      <p className={cx('text-xs', r.status === 'Overdue' ? 'text-red-700' : 'text-amber-700')}>{relativeDue(r.dueDate)}</p>
                    </div>
                    <span className="num text-[13px] text-zinc-900">{formatCurrency(r.amountDue)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              onClick={() => {
                setBellOpen(false);
                setCurrentTab('reminders');
              }}
              className="w-full flex items-center justify-between px-4 h-10 border-t border-zinc-100 text-[13px] font-medium text-zinc-900 hover:bg-zinc-50"
            >
              Open follow-ups <ArrowRight className="w-3.5 h-3.5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {canEdit && (
        <>
          <span className="hidden md:inline-flex">
            <Button variant="onDark" icon={CreditCard} onClick={onOpenRecordPayment} kbd="P" className="h-9">
              Record payment
            </Button>
          </span>
          <Button variant="lime" icon={UserPlus} onClick={onOpenEnrollStudent} kbd="N" className="h-9 max-sm:px-2.5">
            <span className="hidden sm:inline">Enroll student</span>
            <span className="sm:hidden">Enroll</span>
          </Button>
        </>
      )}
    </header>
  );
};
