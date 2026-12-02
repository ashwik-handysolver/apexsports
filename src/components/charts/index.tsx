import React, { useState } from 'react';
import { cx } from '../ui';
import { formatCompact, formatCurrency, shortMode } from '../../utils/formatters';

/** Tightest round scale (3-5 steps of 1, 2, 2.5 or 5 x 10^n) with the top tick above the max. */
export const niceScale = (max: number) => {
  if (max <= 0) return { top: 4, step: 1, steps: 4 };
  let best = { top: Infinity, step: 1, steps: 4 };
  for (const steps of [3, 4, 5]) {
    const pow = Math.pow(10, Math.floor(Math.log10(max / steps)));
    for (const m of [1, 2, 2.5, 5, 10]) {
      const step = m * pow;
      if (step * steps > max && step * steps < best.top) best = { top: step * steps, step, steps };
    }
  }
  return best;
};

/* ======================================================================
 * Monthly bars: collected (solid) against the amount that fell due (outline)
 * ====================================================================== */

export interface MonthPoint {
  key: string;
  label: string;
  collected: number;
  due: number;
  current: boolean;
}

export const MonthlyCollectionsChart: React.FC<{ data: MonthPoint[]; height?: number }> = ({ data, height = 200 }) => {
  const [hover, setHover] = useState<number | null>(null);
  const scale = niceScale(Math.max(...data.map((d) => Math.max(d.collected, d.due)), 1));
  const pct = (v: number) => `${(v / scale.top) * 100}%`;
  const summary = data.map((d) => `${d.label}: collected ${formatCurrency(d.collected)}, due ${formatCurrency(d.due)}`).join('; ');

  return (
    <div>
      <div className="relative" style={{ height }} role="img" aria-label={`Monthly collections. ${summary}`}>
        {Array.from({ length: scale.steps + 1 }, (_, i) => (
          <div key={i} className="absolute inset-x-0 flex items-center gap-2 pointer-events-none" style={{ bottom: `${(i / scale.steps) * 100}%`, transform: 'translateY(50%)' }}>
            <span className="num w-12 shrink-0 text-right text-[11px] text-zinc-500">{formatCompact(scale.step * i)}</span>
            <span className={cx('flex-1 h-px', i === 0 ? 'bg-zinc-300' : 'bg-zinc-200/70')} />
          </div>
        ))}
        <div className="absolute inset-y-0 left-14 right-0 flex items-end">
          {data.map((d, i) => (
            <button
              key={d.key}
              type="button"
              aria-label={`${d.label}: collected ${formatCurrency(d.collected)}, due ${formatCurrency(d.due)}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className={cx('relative flex-1 h-full flex items-end justify-center gap-1 px-1.5 outline-none transition-colors', hover === i && 'bg-zinc-900/[0.04]')}
            >
              <span className="bar-grow w-full max-w-[20px] rounded-t-sm border border-b-0 border-zinc-400 hatch" style={{ height: d.due ? pct(d.due) : 0, animationDelay: `${i * 60}ms` }} />
              <span
                className={cx('bar-grow w-full max-w-[20px] rounded-t-sm transition-colors', d.current ? 'bg-lime shadow-[inset_0_0_0_1px_var(--color-lime-deep)]' : 'bg-forest-600')}
                style={{ height: d.collected ? pct(d.collected) : 0, animationDelay: `${i * 60 + 80}ms` }}
              />
              {hover === i && (
                <span
                  role="tooltip"
                  className="absolute z-10 bottom-full mb-2 left-1/2 -translate-x-1/2 w-44 rounded-lg bg-ink px-3 py-2 text-left text-xs text-white shadow-pop animate-fade-in pointer-events-none"
                >
                  <span className="block text-[11px] font-semibold text-lime mb-1">{d.label}</span>
                  <span className="flex justify-between gap-2">
                    <span className="text-zinc-300">Collected</span>
                    <span className="num">{formatCurrency(d.collected)}</span>
                  </span>
                  <span className="flex justify-between gap-2">
                    <span className="text-zinc-300">Fell due</span>
                    <span className="num">{formatCurrency(d.due)}</span>
                  </span>
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="flex mt-2 pl-14">
        {data.map((d) => (
          <span key={d.key} className={cx('flex-1 text-center text-[11px]', d.current ? 'text-zinc-900 font-semibold' : 'text-zinc-500 font-medium')}>
            {d.label}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-forest-600" aria-hidden /> Collected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-lime shadow-[inset_0_0_0_1px_var(--color-lime-deep)]" aria-hidden /> This month
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 border border-zinc-400 hatch" aria-hidden /> Instalments that fell due
        </span>
      </div>
      <table className="sr-only">
        <caption>Monthly collections</caption>
        <thead>
          <tr>
            <th>Month</th>
            <th>Collected</th>
            <th>Fell due</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <td>{d.label}</td>
              <td>{formatCurrency(d.collected)}</td>
              <td>{formatCurrency(d.due)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/* ======================================================================
 * Segmented bar: how the billed amount splits
 * ====================================================================== */

export interface Segment {
  label: string;
  value: number;
  className: string;
  description?: string;
}

export const SegmentedBar: React.FC<{ segments: Segment[]; total: number; label: string }> = ({ segments, total, label }) => {
  const [hover, setHover] = useState<string | null>(null);
  const safe = Math.max(1, total);
  return (
    <div>
      <div
        className="flex h-4 w-full gap-[2px] overflow-hidden rounded-md bg-zinc-100"
        role="img"
        aria-label={`${label}: ${segments.map((s) => `${s.label} ${formatCurrency(s.value)}`).join(', ')}`}
      >
        {segments.map((s) =>
          s.value > 0 ? (
            <div
              key={s.label}
              onMouseEnter={() => setHover(s.label)}
              onMouseLeave={() => setHover(null)}
              className={cx('bar-sprint h-full transition-opacity duration-150', s.className, hover && hover !== s.label && 'opacity-40')}
              style={{ width: `${(s.value / safe) * 100}%` }}
              title={`${s.label}: ${formatCurrency(s.value)}`}
            />
          ) : null
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3">
        {segments.map((s) => (
          <div
            key={s.label}
            onMouseEnter={() => setHover(s.label)}
            onMouseLeave={() => setHover(null)}
            className={cx('min-w-0 transition-opacity duration-150', hover && hover !== s.label && 'opacity-50')}
          >
            <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className={cx('w-2.5 h-2.5 shrink-0', s.className)} aria-hidden />
              {s.label}
            </dt>
            <dd className="mt-1 flex items-baseline gap-1.5">
              <span className="num text-[15px] font-bold text-zinc-900">{formatCurrency(s.value)}</span>
              <span className="num text-xs text-zinc-500">{total > 0 ? Math.round((s.value / total) * 100) : 0}%</span>
            </dd>
            {s.description && <dd className="text-xs text-zinc-500 mt-0.5 truncate">{s.description}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
};

/* ======================================================================
 * Payment method split
 * ====================================================================== */

const methodShades = ['bg-forest-700', 'bg-lime', 'bg-sky-500', 'bg-red-400', 'bg-zinc-400'];

export const MethodBreakdown: React.FC<{ methods: { mode: string; amount: number; count: number; share: number }[] }> = ({ methods }) => {
  const total = methods.reduce((s, m) => s + m.amount, 0);
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded-md bg-zinc-100" role="img" aria-label={`Payment methods: ${methods.map((m) => `${shortMode(m.mode)} ${Math.round(m.share)}%`).join(', ')}`}>
        {methods.map((m, i) => (m.amount > 0 ? <div key={m.mode} className={methodShades[i]} style={{ width: `${m.share}%` }} /> : null))}
      </div>
      <ul className="mt-4">
        {methods.map((m, i) => (
          <li key={m.mode} className="flex items-center gap-3 text-[13px] py-2.5 border-b border-zinc-900/[0.07] last:border-0">
            <span className={cx('w-2.5 h-2.5 shrink-0', methodShades[i], i === 1 && 'shadow-[inset_0_0_0_1px_var(--color-lime-deep)]')} aria-hidden />
            <span className="flex-1 min-w-0 truncate text-zinc-700">{shortMode(m.mode)}</span>
            <span className="num text-xs text-zinc-500 w-6 text-right" title={`${m.count} payments`}>{m.count}</span>
            <span className={cx('num w-24 text-right font-semibold', m.amount ? 'text-zinc-900' : 'text-zinc-500')}>{formatCurrency(m.amount)}</span>
            <span className="num text-xs text-zinc-500 w-10 text-right">{total ? `${Math.round(m.share)}%` : '-'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
