import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useApp } from '../../context/AppContext';
import { dbStore } from '../../services/dbStore';
import { PaymentPlanPreset } from '../../types';
import { AgeBadge, Avatar, Button, CourtLines, Field, Input, Select, SportIcon, SportTag, Textarea, cx, inputClass } from '../ui';
import { ageOn, sportMeta } from '../../utils/sports';
import { formatCurrency, formatDate, todayISO } from '../../utils/formatters';

interface StudentEnrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (studentId: string) => void;
}

// Day offsets mirror dbStore.generateInstallmentPlanForStudent
const PLANS: { id: PaymentPlanPreset; label: string; split: number[]; days?: number[] }[] = [
  { id: '100% Lump Sum', label: 'Pay in full', split: [100], days: [7] },
  { id: '10% Reg + 90% Balance', label: '10 / 90', split: [10, 90], days: [5, 30] },
  { id: '30% Reg + 30% Mid + 40% Final', label: '30 / 30 / 40', split: [30, 30, 40], days: [7, 30, 50] },
  { id: 'Custom Installments', label: 'Custom', split: [] },
];

const SPORTS = ['Football', 'Cricket', 'Badminton', 'Tennis', 'Basketball', 'Swimming', 'Athletics', 'Hockey', 'Other'];

type CustomRow = { name: string; amount: number; percentage: number; dueDate: string; remarks: string };

const emptyForm = (programId: string, fee: number) => ({
  fullName: '',
  phoneNumber: '',
  email: '',
  parentName: '',
  parentPhone: '',
  address: '',
  city: 'Bengaluru',
  state: 'Karnataka',
  country: 'India',
  dateOfBirth: '2010-01-01',
  gender: 'Male' as 'Male' | 'Female' | 'Other',
  sport: 'Football',
  programId,
  totalProgramFee: fee,
  paymentPlan: '30% Reg + 30% Mid + 40% Final' as PaymentPlanPreset,
  notes: '',
});

/** A form section numbered like a match programme: 01 Student, 02 Parent… */
const Section: React.FC<{ title: string; step: number; description?: string; children: React.ReactNode }> = ({ title, step, description, children }) => (
  <section className="space-y-4">
    <div>
      <h3 className="flex items-baseline gap-2.5 pb-2 border-b border-zinc-300">
        <span className="score text-[22px] text-forest-600 leading-none">{String(step).padStart(2, '0')}</span>
        <span className="eyebrow text-zinc-900">{title}</span>
      </h3>
      {description && <p className="text-[13px] text-zinc-500 mt-0.5">{description}</p>}
    </div>
    {children}
  </section>
);

export const StudentEnrollModal: React.FC<StudentEnrollModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { programs, addToast, refreshData } = useApp();
  const openPrograms = programs.filter((p) => p.status === 'Active' || p.status === 'Draft');
  const defaultProgram = openPrograms[0] || programs[0];

  const [form, setForm] = useState(emptyForm(defaultProgram?.id || '', defaultProgram?.totalFee || 100000));
  const [custom, setCustom] = useState<CustomRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const fee = defaultProgram?.totalFee || 100000;
    setForm(emptyForm(defaultProgram?.id || '', fee));
    setCustom([
      { name: 'Booking deposit', amount: Math.round(fee * 0.25), percentage: 25, dueDate: todayISO(), remarks: '' },
      { name: 'Balance', amount: fee - Math.round(fee * 0.25), percentage: 75, dueDate: '', remarks: '' },
    ]);
    setError(null);
  }, [isOpen]);

  const set = <K extends keyof ReturnType<typeof emptyForm>>(key: K, value: ReturnType<typeof emptyForm>[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const selectedProgram = programs.find((p) => p.id === form.programId);

  const changeProgram = (id: string) => {
    const p = programs.find((x) => x.id === id);
    setForm((f) => ({ ...f, programId: id, totalProgramFee: p ? p.totalFee : f.totalProgramFee }));
  };

  const updateRow = (i: number, field: keyof CustomRow, value: any) => {
    setCustom((rows) => {
      const next = [...rows];
      next[i] = { ...next[i], [field]: value };
      if (field === 'amount' && form.totalProgramFee > 0) next[i].percentage = Math.round((Number(value) / form.totalProgramFee) * 100);
      if (field === 'percentage' && form.totalProgramFee > 0) next[i].amount = Math.round((Number(value) / 100) * form.totalProgramFee);
      return next;
    });
  };

  const customTotal = custom.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const isCustom = form.paymentPlan === 'Custom Installments';
  const plan = PLANS.find((p) => p.id === form.paymentPlan)!;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.fullName.trim() || !form.phoneNumber.trim() || !form.parentName.trim()) {
      return setError('Student name, phone number and parent name are required.');
    }
    if (form.totalProgramFee <= 0) return setError('Program fee must be more than zero.');
    if (!selectedProgram) return setError('Choose a program.');
    if (isCustom) {
      if (custom.length === 0) return setError('Add at least one instalment.');
      if (Math.round(customTotal) !== Math.round(form.totalProgramFee)) {
        return setError(`Installments add up to ${formatCurrency(customTotal)} but the fee is ${formatCurrency(form.totalProgramFee)}.`);
      }
    }

    try {
      const student = dbStore.enrollStudent(
        {
          fullName: form.fullName.trim(),
          phoneNumber: form.phoneNumber.trim(),
          email: form.email.trim(),
          parentName: form.parentName.trim(),
          parentPhone: form.parentPhone.trim() || form.phoneNumber.trim(),
          address: form.address,
          city: form.city,
          state: form.state,
          country: form.country,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          sport: form.sport,
          programId: selectedProgram.id,
          programName: selectedProgram.name,
          enrollmentDate: todayISO(),
          totalProgramFee: form.totalProgramFee,
          paymentPlan: form.paymentPlan,
          status: 'Active',
          notes: form.notes,
        },
        isCustom ? custom : undefined
      );
      addToast('success', `${student.fullName} enrolled`, `${student.studentId} · payment schedule created.`);
      refreshData();
      onSuccess(student.id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not enroll this student.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Enroll student"
      maxWidth="3xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="enroll-form">
            Enroll student
          </Button>
        </>
      }
    >
      <form id="enroll-form" onSubmit={handleSubmit} className="space-y-8">
        {/* Athlete card: builds as the form is filled in */}
        {(() => {
          const sport = sportMeta(form.sport);
          const age = ageOn(form.dateOfBirth);
          const name = form.fullName.trim();
          return (
            <div className="relative isolate overflow-hidden rounded-xl bg-white shadow-card pl-5 pr-4 py-4 flex items-center gap-4" aria-hidden>
              <span className="absolute left-0 inset-y-0 w-1" style={{ backgroundColor: sport.color }} />
              <span className="pointer-events-none absolute -z-10 -right-10 -top-6 w-[260px] h-[156px] opacity-[0.14]" style={{ color: sport.color }}>
                <CourtLines kind={sport.court} strokeWidth={1.2} className="w-full h-full" />
              </span>
              <Avatar name={name || 'New Athlete'} sport={form.sport} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="eyebrow text-[10px] text-zinc-500">Athlete card</p>
                <p className={cx('mt-0.5 text-[18px] font-semibold truncate', name ? 'text-zinc-900' : 'text-zinc-400')}>{name || 'New athlete'}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-zinc-500">
                  <SportTag sport={sport} variant="solid" />
                  <AgeBadge dob={form.dateOfBirth} />
                  {age !== null && <span className="num">{age} yrs · {form.gender}</span>}
                  {selectedProgram && <span className="truncate max-w-[260px]">{selectedProgram.name}</span>}
                </div>
              </div>
            </div>
          );
        })()}

        <Section title="Student" step={1}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full name" required className="sm:col-span-2">
              <Input autoFocus value={form.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Aarav Sharma" />
            </Field>
            <Field label="Phone" required>
              <Input type="tel" value={form.phoneNumber} onChange={(e) => set('phoneNumber', e.target.value)} placeholder="+91 98765 43210" />
            </Field>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="aarav@example.com" />
            </Field>
            <Field label="Date of birth">
              <Input type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} />
            </Field>
            <Field label="Gender">
              <Select value={form.gender} onChange={(e) => set('gender', e.target.value as any)}>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </Select>
            </Field>
            {/* Sport picker: each sport as a chip with its glyph; the chosen one takes its kit colour */}
            <fieldset className="sm:col-span-2">
              <legend className="block text-[13px] font-semibold text-zinc-800 mb-1.5">Sport</legend>
              <div role="radiogroup" aria-label="Sport" className="flex flex-wrap gap-2">
                {SPORTS.map((s) => {
                  const meta = sportMeta(s);
                  const on = form.sport === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set('sport', s)}
                      className={cx(
                        'inline-flex items-center gap-1.5 h-8 pl-2 pr-3 rounded-full text-[13px] font-medium ring-1 ring-inset transition-[background-color,color,box-shadow] duration-150',
                        on ? 'text-white ring-transparent shadow-[0_2px_8px_-3px_rgb(0_0_0/0.35)]' : 'bg-white text-zinc-700 ring-zinc-300 hover:ring-zinc-500'
                      )}
                      style={on ? { backgroundColor: meta.color } : undefined}
                    >
                      <span className="inline-flex" style={on ? undefined : { color: meta.color }}>
                        <SportIcon sport={meta} className="w-4 h-4" strokeWidth={1.9} />
                      </span>
                      {s}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </Section>

        <Section title="Parent or guardian" step={2}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Name" required>
              <Input value={form.parentName} onChange={(e) => set('parentName', e.target.value)} placeholder="Rajesh Sharma" />
            </Field>
            <Field label="Phone (WhatsApp)">
              <Input type="tel" value={form.parentPhone} onChange={(e) => set('parentPhone', e.target.value)} placeholder="+91 98765 43210" />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <Input value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Street and area" />
            </Field>
            <div className="sm:col-span-2 grid grid-cols-3 gap-4">
              <Field label="City">
                <Input value={form.city} onChange={(e) => set('city', e.target.value)} />
              </Field>
              <Field label="State">
                <Input value={form.state} onChange={(e) => set('state', e.target.value)} />
              </Field>
              <Field label="Country">
                <Input value={form.country} onChange={(e) => set('country', e.target.value)} />
              </Field>
            </div>
          </div>
        </Section>

        <Section title="Programme and fees" step={3}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Program" className="sm:col-span-2">
              <Select value={form.programId} onChange={(e) => changeProgram(e.target.value)}>
                {programs.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.status === 'Cancelled'}>
                    {p.name}
                    {p.status !== 'Active' ? ` (${p.status})` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Total fee">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">₹</span>
                <input
                  type="number"
                  min={1}
                  value={form.totalProgramFee || ''}
                  onChange={(e) => set('totalProgramFee', Number(e.target.value))}
                  className={cx(inputClass, 'num pl-7')}
                />
              </div>
            </Field>
          </div>

          <div>
            <p className="text-[13px] font-medium text-zinc-700 mb-1.5">Payment plan</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PLANS.map((p) => {
                const sel = p.id === form.paymentPlan;
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => set('paymentPlan', p.id)}
                    className={cx(
                      'rounded-xl px-3 py-2.5 text-left transition-shadow',
                      sel ? 'bg-white shadow-[0_0_0_1.5px_var(--color-zinc-900)]' : 'bg-white shadow-card hover:bg-zinc-50'
                    )}
                  >
                    <p className="text-[13px] font-medium text-zinc-900">{p.label}</p>
                    <div className="mt-2 flex gap-0.5 h-1.5">
                      {(p.split.length ? p.split : [25, 25, 25, 25]).map((s, i) => (
                        <span
                          key={i}
                          className={cx('', sel ? 'bg-zinc-900' : 'bg-zinc-300', !p.split.length && 'opacity-40')}
                          style={{ width: `${s}%` }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {!isCustom ? (
            <div className="rounded-xl bg-zinc-50 px-4 py-3">
              <p className="text-xs text-zinc-500 mb-2">Schedule</p>
              <div className="space-y-1.5">
                {plan.split.map((s, i) => (
                  <div key={i} className="flex justify-between text-[13px]">
                    <span className="text-zinc-600">
                      {plan.split.length === 1 ? 'Full payment' : i === 0 ? 'Registration' : i === plan.split.length - 1 ? 'Final' : 'Mid-term'}{' '}
                      <span className="text-zinc-500">· {s}%</span>
                    </span>
                    <span className="flex items-baseline gap-3">
                      <span className="text-xs text-zinc-500">due {formatDate(new Date(Date.now() + (plan.days?.[i] || 0) * 86400000).toISOString())}</span>
                      <span className="num text-zinc-900">{formatCurrency(Math.round((form.totalProgramFee * s) / 100))}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {custom.map((row, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-12 sm:col-span-4" value={row.name} onChange={(e) => updateRow(i, 'name', e.target.value)} placeholder="Instalment name" />
                  <div className="relative col-span-5 sm:col-span-3">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">₹</span>
                    <input type="number" value={row.amount || ''} onChange={(e) => updateRow(i, 'amount', Number(e.target.value))} className={cx(inputClass, 'num pl-7')} />
                  </div>
                  <div className="relative col-span-3 sm:col-span-1">
                    <input type="number" value={row.percentage || ''} onChange={(e) => updateRow(i, 'percentage', Number(e.target.value))} className={cx(inputClass, 'num pr-6')} aria-label="Percent" />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 text-xs">%</span>
                  </div>
                  <Input className="col-span-3 sm:col-span-3" type="date" value={row.dueDate} onChange={(e) => updateRow(i, 'dueDate', e.target.value)} aria-label="Due date" />
                  <button
                    type="button"
                    onClick={() => setCustom((r) => r.filter((_, x) => x !== i))}
                    className="col-span-1 h-9 flex items-center justify-center rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50"
                    aria-label="Remove installment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <div className="flex items-center justify-between pt-1">
                <Button
                  size="xs"
                  variant="ghost"
                  icon={Plus}
                  onClick={() => setCustom((r) => [...r, { name: `Installment ${r.length + 1}`, amount: 0, percentage: 0, dueDate: '', remarks: '' }])}
                >
                  Add installment
                </Button>
                <span className={cx('num text-[13px]', Math.round(customTotal) === Math.round(form.totalProgramFee) ? 'text-emerald-700' : 'text-red-600')}>
                  {formatCurrency(customTotal)} of {formatCurrency(form.totalProgramFee)}
                </span>
              </div>
            </div>
          )}

          <Field label="Notes">
            <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Kit size, medical notes, scholarship…" rows={2} />
          </Field>
        </Section>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>}
      </form>
    </Modal>
  );
};
