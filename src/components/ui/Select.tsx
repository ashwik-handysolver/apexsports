import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Custom dropdown with the same API as a native <select>:
 *   <Select value={v} onChange={(e) => setV(e.target.value)}>
 *     <option value="a">Alpha</option>
 *   </Select>
 * The menu renders in a portal so it is never clipped by scrolling panels or sheets.
 */

interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  placeholder?: string;
}

const textOf = (node: React.ReactNode): string =>
  React.Children.toArray(node)
    .map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : React.isValidElement(c) ? textOf((c.props as any).children) : ''))
    .join('');

const readOptions = (children: React.ReactNode): Option[] => {
  const out: Option[] = [];
  React.Children.toArray(children).forEach((child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as any;
    if (child.type === 'option') {
      const label = textOf(props.children);
      out.push({ value: props.value !== undefined ? String(props.value) : label, label, disabled: !!props.disabled });
    } else if (props?.children) {
      out.push(...readOptions(props.children));
    }
  });
  return out;
};

const triggerClass =
  'w-full h-9 rounded-lg bg-white pl-3 pr-8 text-left text-sm text-zinc-900 shadow-[inset_0_0_0_1px_var(--color-zinc-300)] transition-shadow duration-150 hover:shadow-[inset_0_0_0_1px_var(--color-zinc-400)] focus:outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-forest-600),0_0_0_3px_rgb(200_240_76/0.55)] disabled:bg-zinc-50 disabled:text-zinc-500 disabled:cursor-not-allowed';

export const Select: React.FC<SelectProps> = ({ value, onChange, children, className, disabled, id, placeholder, ...aria }) => {
  const options = useMemo(() => readOptions(children), [children]);
  const current = String(value ?? '');
  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = options[selectedIndex];

  const [open, setOpen] = useState(false);
  const [active, setActiveState] = useState(Math.max(0, selectedIndex));
  // Mirror of the highlighted option so rapid key presses always act on the latest one
  const activeRef = useRef(active);
  const setActive = (next: number | ((prev: number) => number)) => {
    activeRef.current = typeof next === 'function' ? next(activeRef.current) : next;
    setActiveState(activeRef.current);
  };
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const openRef = useRef(false);
  const listId = useId();

  const place = useCallback(() => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    const menuH = Math.min(288, options.length * 34 + 8);
    const up = window.innerHeight - r.bottom < menuH + 12 && r.top > menuH + 12;
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left: r.left, width: Math.max(r.width, 200), up });
  }, [options.length]);

  useLayoutEffect(() => {
    openRef.current = open;
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const choose = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    if (o.value !== current) onChange?.({ target: { value: o.value } });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const step = (from: number, dir: 1 | -1) => {
    for (let i = 1; i <= options.length; i++) {
      const n = (from + dir * i + options.length) % options.length;
      if (!options[n].disabled) return n;
    }
    return from;
  };

  const openMenu = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : step(-1, 1));
    openRef.current = true;
    setOpen(true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!openRef.current) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => step(a, -1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(step(options.length, -1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(activeRef.current);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      openRef.current = false;
      setOpen(false);
    } else if (e.key === 'Tab') {
      setOpen(false);
    } else if (e.key.length === 1) {
      // Type to jump to an option
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const hit = options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
    }
  };

  return (
    <div className={['relative', className].filter(Boolean).join(' ')}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={aria['aria-label']}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        className={triggerClass}
      >
        <span className={['block truncate', selected ? '' : 'text-zinc-400'].join(' ')}>{selected?.label ?? placeholder ?? 'Select…'}</span>
        <ChevronDown
          className={['pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 transition-transform duration-150', open ? 'rotate-180' : ''].join(' ')}
          aria-hidden
        />
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={aria['aria-label']}
            style={{ position: 'fixed', left: pos.left, width: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}
            className="z-[85] max-h-72 overflow-y-auto scrollbar-thin rounded-xl bg-white p-1 shadow-pop animate-pop-in"
          >
            {options.map((o, i) => {
              const isSelected = o.value === current;
              return (
                <li
                  key={o.value + i}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={o.disabled || undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => !o.disabled && setActive(i)}
                  onClick={() => choose(i)}
                  className={[
                    'flex items-center gap-2 min-h-8 px-2.5 py-1.5 rounded-lg text-[13px] select-none transition-colors duration-100',
                    o.disabled ? 'text-zinc-400 cursor-not-allowed' : 'cursor-pointer text-zinc-700',
                    i === active && !o.disabled ? 'bg-zinc-100 text-zinc-900' : '',
                  ].join(' ')}
                >
                  <span className="flex-1 min-w-0 truncate">{o.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-zinc-900" aria-hidden />}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
};
