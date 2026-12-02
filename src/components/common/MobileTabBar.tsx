import React from 'react';
import { BellRing, LayoutDashboard, Menu, Plus, Users } from 'lucide-react';
import { useApp, NavigationTab } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { cx } from '../ui';

interface MobileTabBarProps {
  onRecordPayment: () => void;
  onOpenMenu: () => void;
}

/** Phone navigation: the four daily destinations and the main action, within thumb reach. */
export const MobileTabBar: React.FC<MobileTabBarProps> = ({ onRecordPayment, onOpenMenu }) => {
  const { currentTab, setCurrentTab, setSelectedStudentId, reminders } = useApp();
  const { canEdit } = useAuth();
  const attention = reminders.filter((r) => r.status === 'Overdue' || r.status === 'Due Today').length;

  const tab = (id: NavigationTab, label: string, Icon: React.ElementType, badge?: number) => {
    const active = currentTab === id;
    return (
      <button
        onClick={() => {
          if (id === 'students') setSelectedStudentId(null);
          setCurrentTab(id);
        }}
        aria-current={active ? 'page' : undefined}
        className={cx('relative flex-1 flex flex-col items-center justify-center gap-1 h-14 text-[11px] font-medium', active ? 'text-white' : 'text-white/60')}
      >
        <Icon className={cx("w-5 h-5", active && "text-lime")} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
        {active && <span className="absolute top-0 inset-x-1/4 h-[3px] bg-lime" aria-hidden />}
        {label}
        {!!badge && (
          <span className="num absolute top-1.5 left-1/2 ml-1.5 min-w-4 h-4 px-1 rounded-md bg-red-500 text-white text-[10px] leading-4 text-center tracking-normal" aria-label={`${badge} need follow-up`}>
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <nav aria-label="Quick navigation" className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 flex items-stretch bg-forest-900 border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
      {tab('dashboard', 'Dashboard', LayoutDashboard)}
      {tab('reminders', 'Follow-ups', BellRing, attention)}
      {canEdit && (
        <div className="flex-1 flex items-center justify-center">
          <button
            onClick={onRecordPayment}
            aria-label="Record payment"
            className="w-11 h-11 rounded-lg bg-lime text-forest-950 inline-flex items-center justify-center active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" aria-hidden />
          </button>
        </div>
      )}
      {tab('students', 'Students', Users)}
      <button onClick={onOpenMenu} className="flex-1 flex flex-col items-center justify-center gap-1 h-14 text-[11px] font-medium text-white/60">
        <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden />
        More
      </button>
    </nav>
  );
};
