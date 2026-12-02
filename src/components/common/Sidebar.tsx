import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BellRing,
  CalendarClock,
  Check,
  ChevronsUpDown,
  ClipboardList,
  CreditCard,
  Eye,
  FileText,
  LayoutDashboard,
  Layers,
  Pin,
  PinOff,
  Receipt,
  RotateCcw,
  ScrollText,
  Search,
  Settings,
  Trophy,
  UserCog,
  Users,
} from 'lucide-react';
import { useApp, NavigationTab } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Avatar, CourtLines, cx } from '../ui';
import { ConfirmDialog } from './ConfirmDialog';

export interface NavItem {
  id: NavigationTab;
  label: string;
  icon: React.ElementType;
}

export const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'reminders', label: 'Follow-ups', icon: BellRing },
    ],
  },
  {
    label: 'Athletes',
    items: [
      { id: 'students', label: 'Students', icon: Users },
      { id: 'programs', label: 'Programmes', icon: Trophy },
      { id: 'enrollments', label: 'Enrollments', icon: ClipboardList },
    ],
  },
  {
    label: 'Finance',
    items: [
      { id: 'fee-plans', label: 'Fee plans', icon: Layers },
      { id: 'invoices', label: 'Invoices', icon: FileText },
      { id: 'installments', label: 'Instalments', icon: CalendarClock },
      { id: 'payments', label: 'Payments', icon: CreditCard },
      { id: 'receipts', label: 'Receipts', icon: Receipt },
    ],
  },
  {
    label: 'Insights',
    items: [
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'audit', label: 'Audit log', icon: ScrollText },
    ],
  },
  {
    label: 'Administration',
    items: [
      { id: 'users', label: 'Team & roles', icon: UserCog },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

/** The Apex crest: a lime summit on club forest. */
export const ApexMark: React.FC<{ className?: string }> = ({ className }) => (
  <span className={cx('inline-flex items-center justify-center rounded-md bg-forest-900 shrink-0', className || 'w-8 h-8')} aria-hidden>
    <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]">
      <path d="M12 3.5 21.5 20h-4.3L12 10.6 6.8 20H2.5z" fill="var(--color-lime)" />
      <path d="M9.4 20 12 15.4 14.6 20z" fill="var(--color-lime)" opacity="0.55" />
    </svg>
  </span>
);

/** Floodlit stadium at night; also behind the glass header */
export const SIDEBAR_PHOTO = 'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=640&auto=format&fit=crop&q=60';

export const roleLabel = { admin: 'Admin', accounts: 'Accounts', auditor: 'Auditor · read-only' } as const;

/** Widths used by the layout to offset the page content (desktop only). */
export const SIDEBAR_RAIL = 64;
export const SIDEBAR_FULL = 248;

const useIsDesktop = () => {
  const query = '(min-width: 1024px)';
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setDesktop(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return desktop;
};

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSearch: () => void;
  pinned: boolean;
  onTogglePin: () => void;
}

/**
 * The club-colour column. Desktop: rests as an icon rail and opens over the page on hover or
 * keyboard focus; pinning keeps it open and pushes the page over. Phone and tablet: a drawer.
 */
export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, onOpenSearch, pinned, onTogglePin }) => {
  const { currentTab, setCurrentTab, setSelectedStudentId, reminders, resetDatabase, settings } = useApp();
  const { currentUser, switchUser, users, isAuditor } = useAuth();
  const isDesktop = useIsDesktop();
  const [hovered, setHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const leaveTimer = useRef<number | undefined>(undefined);

  // Open wide when pinned, hovered, using the user menu, or on smaller screens (drawer)
  const wide = !isDesktop || pinned || hovered || menuOpen;
  const floatingOpen = isDesktop && !pinned && wide;

  const overdue = reminders.filter((r) => r.status === 'Overdue').length;
  const dueToday = reminders.filter((r) => r.status === 'Due Today').length;

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenuOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  const expand = () => {
    window.clearTimeout(leaveTimer.current);
    setHovered(true);
  };
  const collapseSoon = () => {
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setHovered(false), 220);
  };

  const go = (id: NavigationTab) => {
    if (id === 'students') setSelectedStudentId(null);
    setCurrentTab(id);
    onClose();
  };

  const orgWord = settings.orgName?.split(/\s+/)[0] || 'Apex';
  const fade = cx('transition-opacity duration-150', wide ? 'opacity-100' : 'opacity-0 pointer-events-none');

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-forest-950/50 lg:hidden animate-fade-in" onClick={onClose} aria-hidden />}

      <aside
        aria-label="Main navigation"
        onMouseEnter={isDesktop ? expand : undefined}
        onMouseLeave={isDesktop ? collapseSoon : undefined}
        onFocus={isDesktop ? expand : undefined}
        onBlur={
          isDesktop
            ? (e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) collapseSoon();
              }
            : undefined
        }
        style={isDesktop ? { width: wide ? SIDEBAR_FULL : SIDEBAR_RAIL } : undefined}
        className={cx(
          'fixed z-50 inset-y-0 left-0 flex flex-col overflow-hidden isolate text-white bg-forest-950/40 backdrop-blur-2xl backdrop-saturate-150 border-r border-white/15',
          // Phone and tablet drawer
          'w-72 transition-transform duration-200',
          isOpen ? 'translate-x-0' : '-translate-x-full',
          // Desktop column
          'lg:translate-x-0 lg:transition-[width,box-shadow] lg:duration-200 lg:ease-[cubic-bezier(0.32,0.72,0,1)]',
          // Resting: a hairline and a short shadow separate it from dark page content. Floating open: a deeper shadow.
          floatingOpen ? 'lg:shadow-[24px_0_48px_-24px_rgb(7_29_20/0.55)]' : 'lg:shadow-[10px_0_28px_-14px_rgb(0_0_0/0.5)]'
        )}
      >
        {/*
         * Glass over a floodlit stadium. The photo is softened like frosted glass (floodlights turn to bokeh),
         * held at the panel's full width so it never re-crops while the rail opens. A translucent forest tint
         * keeps labels readable; a sheen across the top and a lit edge sell the glass.
         */}
        <img
          src={SIDEBAR_PHOTO}
          alt=""
          aria-hidden
          decoding="async"
          className="pointer-events-none absolute -z-10 inset-y-0 left-0 w-72 lg:w-[248px] h-full object-cover object-[42%_45%] scale-110 blur-[3px] saturate-[1.1] opacity-90"
        />
        <div
          className="pointer-events-none absolute -z-10 inset-0 bg-[linear-gradient(180deg,rgb(8_34_24/0.78)_0%,rgb(8_34_24/0.62)_40%,rgb(8_34_24/0.6)_70%,rgb(8_34_24/0.8)_100%)]"
          aria-hidden
        />
        <div className="pointer-events-none absolute -z-10 inset-0 bg-[linear-gradient(125deg,rgb(255_255_255/0.14)_0%,rgb(255_255_255/0.04)_28%,transparent_45%)]" aria-hidden />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-[linear-gradient(180deg,rgb(255_255_255/0.35),rgb(200_240_76/0.25)_50%,rgb(255_255_255/0.12))]" aria-hidden />
        <CourtLines kind="pitch" strokeWidth={1} className="pointer-events-none absolute -bottom-10 -left-24 w-[520px] h-[300px] text-white/[0.06] rotate-90 origin-center" />

        {/* Fixed-width inner column: the panel clips it, so items never reflow while it animates */}
        <div className="relative flex flex-col h-full w-72 lg:w-[248px]">
          {/* Brand + pin */}
          <div className="h-14 flex items-center gap-3 pl-4 pr-3 shrink-0 border-b border-white/10">
            <ApexMark className="w-8 h-8 bg-transparent ring-1 ring-inset ring-white/15" />
            <div className={cx('min-w-0 flex-1', fade)}>
              <p className="display text-[22px] leading-none text-white">{orgWord}</p>
              <p className="eyebrow text-[10px] text-white/55 mt-1">Sports academy</p>
            </div>
            <button
              type="button"
              onClick={onTogglePin}
              aria-pressed={pinned}
              aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
              title={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
              className={cx(
                'hidden lg:inline-flex w-7 h-7 items-center justify-center rounded-md transition-colors',
                pinned ? 'bg-lime text-forest-950 hover:bg-white' : 'text-white/55 hover:text-white hover:bg-white/10',
                fade
              )}
            >
              {pinned ? <PinOff className="w-3.5 h-3.5" aria-hidden /> : <Pin className="w-3.5 h-3.5" aria-hidden />}
            </button>
          </div>

          {/* Search */}
          <div className="px-3 py-2.5">
            <button
              onClick={() => {
                onOpenSearch();
                onClose();
              }}
              title={!wide ? 'Search (Ctrl K)' : undefined}
              className={cx(
                'h-9 flex items-center gap-2 px-3 rounded-md bg-white/[0.08] backdrop-blur-md text-[13px] text-white/70 ring-1 ring-inset ring-white/15 hover:bg-white/[0.14] hover:text-white transition-[background-color,color,width] duration-200',
                wide ? 'w-full' : 'w-10'
              )}
            >
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span className={cx('flex-1 text-left', fade)}>Search</span>
              <kbd className={cx('h-[18px] px-1.5 rounded-sm bg-white/10 font-mono text-[10px] text-white/60 inline-flex items-center', fade)}>Ctrl K</kbd>
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-3 pb-3">
            {navGroups.map((group, gi) => (
              <div key={group.label} className={gi > 0 ? 'mt-4' : ''}>
                <div className="relative h-6 flex items-center">
                  <p className={cx('px-3 eyebrow text-[10px] text-white/50 whitespace-nowrap', fade)}>{group.label}</p>
                  {!wide && gi > 0 && <span className="absolute left-3 w-4 h-px bg-white/20" aria-hidden />}
                </div>
                <ul className="space-y-px">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = currentTab === item.id;
                    const count = item.id === 'reminders' ? overdue + dueToday : 0;
                    return (
                      <li key={item.id}>
                        <button
                          onClick={() => go(item.id)}
                          aria-current={active ? 'page' : undefined}
                          aria-label={!wide ? (count ? `${item.label}, ${count} need follow-up` : item.label) : undefined}
                          title={!wide ? item.label : undefined}
                          className={cx(
                            'relative h-9 flex items-center gap-3 px-3 rounded-md text-[13px] transition-[background-color,color,width] duration-200',
                            wide ? 'w-full' : 'w-10',
                            active ? 'bg-white/[0.14] backdrop-blur-md ring-1 ring-inset ring-white/20 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] text-white font-semibold' : 'text-white/80 hover:text-white hover:bg-white/[0.08]'
                          )}
                        >
                          {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] bg-lime" aria-hidden />}
                          <span className="relative shrink-0">
                            <Icon className={cx('w-4 h-4', active ? 'text-lime' : 'text-white/60')} strokeWidth={active ? 2 : 1.75} aria-hidden />
                            {!wide && count > 0 && (
                              <span className={cx('absolute -top-1 -right-1 w-2 h-2 rounded-full ring-2 ring-forest-900', overdue ? 'bg-red-500' : 'bg-amber-500')} aria-hidden />
                            )}
                          </span>
                          <span className={cx('flex-1 text-left truncate whitespace-nowrap', fade)}>{item.label}</span>
                          {wide && count > 0 && (
                            <span
                              className={cx(
                                'num min-w-5 h-5 px-1.5 rounded-sm text-[11px] font-bold inline-flex items-center justify-center',
                                overdue > 0 ? 'bg-red-500 text-white' : 'bg-amber-500 text-zinc-950'
                              )}
                              aria-label={`${count} need follow-up`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          {isAuditor && wide && (
            <div className="mx-3 mb-2 flex items-start gap-2 rounded-md bg-amber-500/15 px-2.5 py-2 text-xs text-amber-100 ring-1 ring-inset ring-amber-500/30">
              <Eye className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden />
              <span>Read-only auditor access. Editing is turned off.</span>
            </div>
          )}

          {/* Profile */}
          <div className="relative p-3 border-t border-white/15 bg-black/10" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={!wide ? `${currentUser.name}, ${roleLabel[currentUser.role]}` : undefined}
              className={cx('flex items-center gap-2.5 p-1.5 rounded-md hover:bg-white/[0.06] transition-[background-color,width] duration-200', wide ? 'w-full' : 'w-10')}
            >
              <Avatar name={currentUser.name} src={currentUser.avatar} size="sm" className="ring-1 ring-white/20" />
              <span className={cx('min-w-0 flex-1 text-left', fade)}>
                <span className="block text-[13px] font-semibold text-white truncate leading-tight">{currentUser.name}</span>
                <span className="block text-[11px] text-white/55 truncate leading-tight mt-0.5">{roleLabel[currentUser.role]}</span>
              </span>
              <ChevronsUpDown className={cx('w-3.5 h-3.5 text-white/40 shrink-0', fade)} aria-hidden />
            </button>

            {menuOpen && (
              <div role="menu" className="absolute bottom-full left-3 right-3 mb-1 rounded-xl bg-white text-zinc-900 shadow-pop p-1 animate-pop-in">
                <p className="px-2.5 pt-1.5 pb-1 eyebrow text-[10px] text-zinc-500">Switch user (demo)</p>
                {users.map((u) => (
                  <button
                    key={u.id}
                    role="menuitem"
                    onClick={() => {
                      switchUser(u);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-sm hover:bg-zinc-100 text-left"
                  >
                    <Avatar name={u.name} src={u.avatar} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-zinc-900 truncate">{u.name}</p>
                      <p className="text-[11px] text-zinc-500">{roleLabel[u.role]}</p>
                    </div>
                    {u.id === currentUser.id && <Check className="w-3.5 h-3.5 text-zinc-900" aria-label="Current user" />}
                  </button>
                ))}
                <div className="my-1 h-px bg-zinc-200" />
                <button
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmReset(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-sm hover:bg-red-50 text-[13px] text-red-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                  Reset demo data
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <ConfirmDialog
        open={confirmReset}
        danger
        title="Reset all data?"
        description="Every student, payment, receipt and invoice will go back to the original demo data. Changes you made will be lost."
        confirmLabel="Reset data"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          resetDatabase();
        }}
      />
    </>
  );
};
