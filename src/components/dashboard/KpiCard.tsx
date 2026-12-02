import React from 'react';
import { ArrowRight } from 'lucide-react';
import { CourtLines, SportIcon, cx } from '../ui';
import type { CourtKind, SportMeta } from '../../utils/sports';

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  /** One line under the value: context or a comparison */
  meta?: React.ReactNode;
  /** Extra detail rows at the foot of the cell */
  footer?: React.ReactNode;
  tone?: 'default' | 'danger';
  action?: { label: string; onClick: () => void };
  /** Faint court drawing in the corner: a quiet sporting cue */
  court?: CourtKind;
  /** The figure split by sport, shown as small glyph + amount pairs */
  sports?: { sport: SportMeta; amount: number }[];
  formatAmount?: (n: number) => string;
}

/**
 * One money figure inside a shared panel. Cells are separated by the panel's dividers,
 * never boxed individually. The danger tone is reserved for money that is overdue.
 */
export const KpiCard: React.FC<KpiCardProps> = ({ label, value, meta, footer, tone = 'default', action, court, sports, formatAmount = String }) => (
  <section aria-label={label} className="relative isolate overflow-hidden flex flex-col min-w-0 p-5">
    {court && (
      <CourtLines
        kind={court}
        strokeWidth={1.4}
        className={cx('pointer-events-none absolute -z-10 -right-10 -bottom-8 w-[190px] h-[114px] -rotate-6', tone === 'danger' ? 'text-red-600/[0.07]' : 'text-forest-600/[0.08]')}
      />
    )}
    <div className="flex items-center justify-between gap-2">
      <h3 className={cx('flex items-center gap-2 text-[13px] font-medium', tone === 'danger' ? 'text-red-700' : 'text-zinc-500')}>
        {tone === 'danger' && <span className="w-1.5 h-1.5 rounded-full bg-red-600" aria-hidden />}
        {label}
      </h3>
      {action && (
        <button
          onClick={action.onClick}
          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-forest-600 transition-colors rounded-sm"
        >
          {action.label}
          <ArrowRight className="w-3 h-3" aria-hidden />
        </button>
      )}
    </div>
    <p className={cx('score mt-2 text-[34px] truncate', tone === 'danger' ? 'text-red-600' : 'text-zinc-900')}>{value}</p>
    {meta && <div className="mt-1 text-[13px] text-zinc-600">{meta}</div>}
    {sports && sports.length > 0 && (
      <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1" aria-label={`${label} by sport`}>
        {sports.map((s) => (
          <li key={s.sport.key} title={`${s.sport.label}: ${formatAmount(s.amount)}`} className="inline-flex items-center gap-1 text-[11px]">
            <span style={{ color: s.sport.color }} className="inline-flex">
              <SportIcon sport={s.sport} className="w-3.5 h-3.5" strokeWidth={2} />
            </span>
            <span className="num font-semibold text-zinc-700">{formatAmount(s.amount)}</span>
          </li>
        ))}
      </ul>
    )}
    {footer && <div className="pt-4">{footer}</div>}
  </section>
);
