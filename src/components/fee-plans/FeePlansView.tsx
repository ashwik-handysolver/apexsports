import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Card, PageHeader, Select, cx, inputClass } from '../ui';
import { formatCurrency } from '../../utils/formatters';

/*
 * The plans below mirror exactly what dbStore generates at enrollment
 * (generateInstallmentPlanForStudent): same splits, same day offsets.
 */
const PLANS = [
  {
    id: '100% Lump Sum',
    name: 'Pay in full',
    kind: 'One-time',
    description: 'A single payment. Suits short camps, trials and workshops.',
    steps: [{ name: 'Full programme fee', pct: 100, day: 7 }],
  },
  {
    id: '10% Reg + 90% Balance',
    name: 'Deposit and balance',
    kind: 'Instalments',
    description: 'A small deposit holds the seat. Common for international tours.',
    steps: [
      { name: 'Registration deposit', pct: 10, day: 5 },
      { name: 'Balance', pct: 90, day: 30 },
    ],
  },
  {
    id: '30% Reg + 30% Mid + 40% Final',
    name: 'Three instalments',
    kind: 'Instalments',
    description: 'The default for clinics and academy seasons.',
    steps: [
      { name: 'Registration deposit', pct: 30, day: 7 },
      { name: 'Mid-programme', pct: 30, day: 30 },
      { name: 'Final balance', pct: 40, day: 50 },
    ],
  },
  {
    id: 'Custom Installments',
    name: 'Custom schedule',
    kind: 'Instalments',
    description: 'Any number of instalments with your own amounts and due dates, set for one student at enrollment.',
    steps: [],
  },
];

const shades = ['bg-zinc-900', 'bg-zinc-500', 'bg-zinc-300'];

export const FeePlansView: React.FC = () => {
  const { students, programs } = useApp();
  const [programId, setProgramId] = useState(programs[0]?.id || '');
  const [fee, setFee] = useState<number>(programs[0]?.totalFee || 100000);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance · payment structures"
        title="Fee plans"
        description="How a programme fee splits into instalments. Preview any plan against a real programme fee."
      />

      <Card className="p-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <label className="block flex-1 sm:max-w-sm">
          <span className="block text-[13px] font-semibold text-zinc-800 mb-1.5">Preview for programme</span>
          <Select
            value={programId}
            onChange={(e) => {
              setProgramId(e.target.value);
              setFee(programs.find((p) => p.id === e.target.value)?.totalFee || 0);
            }}
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="block sm:w-44">
          <span className="block text-[13px] font-medium text-zinc-700 mb-1.5">Programme fee</span>
          <span className="relative block">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">₹</span>
            <input type="number" min={0} step={1000} value={fee || ''} onChange={(e) => setFee(Number(e.target.value) || 0)} className={cx(inputClass, 'num pl-7')} />
          </span>
        </label>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {PLANS.map((plan) => {
          const users = students.filter((s) => s.paymentPlan === plan.id);
          const byProgramme = programs.map((p) => ({ p, n: users.filter((s) => s.programId === p.id).length })).filter((x) => x.n > 0);
          return (
            <Card key={plan.id} className="p-5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-zinc-900">{plan.name}</h2>
                    <Badge tone="neutral">{plan.kind}</Badge>
                  </div>
                </div>
                <span className="num shrink-0 text-xs text-zinc-500">
                  {users.length} student{users.length === 1 ? '' : 's'}
                </span>
              </div>

              {plan.steps.length > 0 ? (
                <>
                  <div className="mt-5 flex gap-1 h-2" role="img" aria-label={plan.steps.map((s) => `${s.name} ${s.pct}%`).join(', ')}>
                    {plan.steps.map((s, i) => (
                      <span key={i} className={cx('', shades[i])} style={{ width: `${s.pct}%` }} />
                    ))}
                  </div>
                  <table className="mt-4 w-full text-[13px]">
                    <thead className="sr-only">
                      <tr>
                        <th>Instalment</th>
                        <th>Due</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.steps.map((s, i) => (
                        <tr key={i} className="border-b border-zinc-100 last:border-0">
                          <td className="py-2">
                            <span className="flex items-center gap-2.5">
                              <span className={cx('w-2 h-2 rounded-full shrink-0', shades[i])} aria-hidden />
                              <span className="text-zinc-900">{s.name}</span>
                              <span className="num text-zinc-500">{s.pct}%</span>
                            </span>
                          </td>
                          <td className="py-2 text-zinc-500 whitespace-nowrap">{s.day} days after enrollment</td>
                          <td className="py-2 num text-right text-zinc-900">{formatCurrency(Math.round((fee * s.pct) / 100))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ) : (
                <div className="mt-5 rounded-lg bg-zinc-50 px-4 py-5 text-center text-[13px] text-zinc-500">Instalments are set per student in the enrollment form.</div>
              )}

              <div className="mt-auto pt-4">
                <p className="text-xs text-zinc-500 mb-1.5">Used in</p>
                {byProgramme.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {byProgramme.map(({ p, n }) => (
                      <span key={p.id} className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-zinc-100 text-xs text-zinc-700 max-w-full">
                        <span className="truncate max-w-[220px]">{p.name}</span>
                        <span className="num text-zinc-500">{n}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">No students on this plan yet</p>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
