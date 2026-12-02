import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronsUpDown, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar, cx } from '../ui';
import { formatCurrency } from '../../utils/formatters';

interface StudentPickerProps {
  value: string;
  onChange: (studentId: string) => void;
  /** Only list students that still owe money */
  onlyWithBalance?: boolean;
}

/** Searchable student selector showing each student's balance. */
export const StudentPicker: React.FC<StudentPickerProps> = ({ value, onChange, onlyWithBalance }) => {
  const { students, payments } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const withBalance = useMemo(
    () =>
      students.map((s) => {
        const paid = payments.filter((p) => p.studentId === s.id).reduce((sum, p) => sum + p.amount, 0);
        return { s, balance: Math.max(0, s.totalProgramFee - paid) };
      }),
    [students, payments]
  );

  const q = query.trim().toLowerCase();
  const options = withBalance
    .filter(({ balance }) => !onlyWithBalance || balance > 0)
    .filter(({ s }) => !q || [s.fullName, s.studentId, s.parentName, s.programName].some((f) => f.toLowerCase().includes(q)));

  const selected = withBalance.find(({ s }) => s.id === value);

  useEffect(() => {
    if (!open) return;
    setActive(0);
    setTimeout(() => inputRef.current?.focus(), 0);
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 shadow-card hover:bg-zinc-50 text-left transition-colors"
      >
        {selected ? (
          <>
            <Avatar name={selected.s.fullName} sport={selected.s.sport} size="md" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-zinc-900 truncate">{selected.s.fullName}</p>
              <p className="text-xs text-zinc-500 truncate">
                {selected.s.studentId} · {selected.s.programName}
              </p>
            </div>
          </>
        ) : (
          <span className="flex-1 text-sm text-zinc-500 py-1.5">Choose a student…</span>
        )}
        <ChevronsUpDown className="w-4 h-4 text-zinc-500 shrink-0" />
      </button>

      {open && (
        <div
          className="absolute z-20 left-0 right-0 mt-1.5 rounded-xl bg-white shadow-pop overflow-hidden animate-pop-in"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(options.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (options[active]) choose(options[active].s.id);
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setOpen(false);
            }
          }}
        >
          <div className="flex items-center gap-2 px-3 h-10 border-b border-zinc-100">
            <Search className="w-4 h-4 text-zinc-500" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              placeholder="Search name, ID, parent or program"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-400"
            />
          </div>
          <ul className="max-h-64 overflow-y-auto scrollbar-thin p-1">
            {options.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-zinc-500">No students found</li>}
            {options.map(({ s, balance }, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(s.id)}
                  className={cx('w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left', i === active && 'bg-zinc-100')}
                >
                  <Avatar name={s.fullName} sport={s.sport} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-zinc-900 truncate">{s.fullName}</p>
                    <p className="text-xs text-zinc-500 truncate">{s.programName}</p>
                  </div>
                  <span className={cx('num text-xs', balance > 0 ? 'text-zinc-700' : 'text-emerald-600')}>
                    {balance > 0 ? formatCurrency(balance) : 'Paid'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
