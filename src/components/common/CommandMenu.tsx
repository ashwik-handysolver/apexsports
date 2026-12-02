import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, CreditCard, FileText, Plus, Receipt, Search, Trophy, UserPlus } from 'lucide-react';
import { useApp, NavigationTab } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { navGroups } from './Sidebar';
import { Avatar, Kbd, cx } from '../ui';
import { formatCurrency } from '../../utils/formatters';

interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
  onRecordPayment: () => void;
  onEnrollStudent: () => void;
  onCreateProgram: () => void;
  onGenerateInvoice: () => void;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  run: () => void;
}

export const CommandMenu: React.FC<CommandMenuProps> = ({
  open,
  onClose,
  onRecordPayment,
  onEnrollStudent,
  onCreateProgram,
  onGenerateInvoice,
}) => {
  const { students, programs, invoices, receipts, setCurrentTab, setSelectedStudentId, setSelectedInvoiceId, setSelectedReceiptId } = useApp();
  const { canEdit } = useAuth();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const match = (...fields: string[]) => !q || fields.some((f) => f?.toLowerCase().includes(q));
    const out: CommandItem[] = [];
    const icon = (Icon: React.ElementType) => <Icon className="w-4 h-4 text-zinc-500" strokeWidth={1.75} />;

    if (canEdit) {
      const actions: CommandItem[] = [
        { id: 'a-pay', group: 'Actions', label: 'Record a payment', hint: 'P', icon: icon(CreditCard), run: onRecordPayment },
        { id: 'a-enroll', group: 'Actions', label: 'Enroll a student', hint: 'N', icon: icon(UserPlus), run: onEnrollStudent },
        { id: 'a-prog', group: 'Actions', label: 'Create a program', icon: icon(Plus), run: onCreateProgram },
        { id: 'a-inv', group: 'Actions', label: 'Generate final invoice', icon: icon(FileText), run: onGenerateInvoice },
      ];
      out.push(...actions.filter((a) => match(a.label)));
    }

    students
      .filter((s) => q && match(s.fullName, s.studentId, s.parentName, s.phoneNumber, s.email))
      .slice(0, 6)
      .forEach((s) =>
        out.push({
          id: `s-${s.id}`,
          group: 'Students',
          label: s.fullName,
          hint: s.studentId,
          icon: <Avatar name={s.fullName} sport={s.sport} size="xs" />,
          run: () => {
            setSelectedStudentId(s.id);
            setCurrentTab('students');
          },
        })
      );

    programs
      .filter((p) => q && match(p.name, p.location, p.type))
      .slice(0, 4)
      .forEach((p) =>
        out.push({
          id: `p-${p.id}`,
          group: 'Programs',
          label: p.name,
          hint: p.type,
          icon: icon(Trophy),
          run: () => setCurrentTab('programs'),
        })
      );

    invoices
      .filter((i) => q && match(i.invoiceNumber, i.studentName))
      .slice(0, 4)
      .forEach((i) =>
        out.push({
          id: `i-${i.id}`,
          group: 'Invoices',
          label: `${i.invoiceNumber} · ${i.studentName}`,
          hint: formatCurrency(i.totalFee),
          icon: icon(FileText),
          run: () => setSelectedInvoiceId(i.id),
        })
      );

    receipts
      .filter((r) => q && match(r.receiptNumber, r.studentName, r.transactionReference))
      .slice(0, 4)
      .forEach((r) =>
        out.push({
          id: `r-${r.id}`,
          group: 'Receipts',
          label: `${r.receiptNumber} · ${r.studentName}`,
          hint: formatCurrency(r.amountPaid),
          icon: icon(Receipt),
          run: () => setSelectedReceiptId(r.id),
        })
      );

    navGroups
      .flatMap((g) => g.items)
      .filter((n) => match(n.label))
      .forEach((n) => {
        const Icon = n.icon;
        out.push({
          id: `n-${n.id}`,
          group: 'Go to',
          label: n.label,
          icon: icon(Icon),
          run: () => {
            if (n.id === 'students') setSelectedStudentId(null);
            setCurrentTab(n.id as NavigationTab);
          },
        });
      });

    return out;
  }, [query, students, programs, invoices, receipts, canEdit]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const run = (item?: CommandItem) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(items[active]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  let lastGroup = '';

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-forest-950/45 animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-xl rounded-xl bg-white shadow-pop overflow-hidden animate-pop-in border-t-[3px] border-lime">
        <div className="flex items-center gap-3 px-4 h-14 border-b border-zinc-200">
          <Search className="w-4 h-4 text-zinc-500" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students, invoices, receipts — or type a command"
            className="flex-1 bg-transparent text-[15px] text-zinc-900 placeholder:text-zinc-400 outline-none"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto scrollbar-thin p-1.5">
          {items.length === 0 && (
            <p className="px-3 py-10 text-center text-[13px] text-zinc-500">No results for "{query}"</p>
          )}
          {items.map((item, index) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <React.Fragment key={item.id}>
                {header && <p className="px-2.5 pt-3 pb-1.5 eyebrow text-[10px] text-zinc-500">{header}</p>}
                <button
                  data-index={index}
                  onMouseMove={() => setActive(index)}
                  onClick={() => run(item)}
                  className={cx(
                    'w-full flex items-center gap-3 h-9 px-2.5 rounded-md text-left text-[13px]',
                    index === active ? 'bg-zinc-100 text-zinc-900 shadow-[inset_3px_0_0_var(--color-forest-600)]' : 'text-zinc-700'
                  )}
                >
                  <span className="w-5 flex justify-center">{item.icon}</span>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.hint && <span className="text-xs text-zinc-500 font-mono">{item.hint}</span>}
                  {index === active && <CornerDownLeft className="w-3.5 h-3.5 text-zinc-500" />}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};
