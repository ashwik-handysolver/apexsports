import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CircleDashed,
  Clock,
  LucideIcon,
  MinusCircle,
  MoreHorizontal,
  Search,
  XCircle,
} from 'lucide-react';
import { sportMeta } from '../../utils/sports';
import { SportIcon } from './sport';

export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');

/* ======================================================================
 * Buttons
 * primary  = forest, the one main action on a view
 * dark     = charcoal, a strong secondary action
 * secondary= outlined
 * ghost    = text only
 *
 * Hover: a fill sweeps in from the left (a ::before layer scaling out from the left edge),
 * the label flips colour to stay readable on the fill, and a trailing arrow nudges forward.
 * Each variant has a fill that suits it; disabled buttons never sweep.
 * ====================================================================== */

type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger' | 'lime' | 'onDark';
type ButtonSize = 'xs' | 'sm' | 'md';

const buttonVariants: Record<ButtonVariant, string> = {
  // Forest, lime sweeps in
  primary:
    'bg-accent text-accent-fg font-semibold before:bg-lime enabled:hover:text-forest-950 disabled:bg-zinc-200 disabled:text-zinc-500',
  // Charcoal, forest sweeps in
  dark: 'bg-ink text-white font-semibold before:bg-forest-600 disabled:bg-zinc-300 disabled:text-zinc-100',
  // Outlined white, forest sweeps in and the label turns white
  secondary:
    'bg-white text-zinc-900 font-semibold shadow-[inset_0_0_0_1px_var(--color-zinc-300)] before:bg-forest-600 enabled:hover:text-white enabled:hover:shadow-[inset_0_0_0_1px_var(--color-forest-600)] disabled:text-zinc-500',
  // Text only, a soft green wash sweeps in
  ghost: 'text-zinc-600 font-semibold before:bg-forest-50 enabled:hover:text-forest-700 disabled:text-zinc-500',
  // Red, a deeper red sweeps in
  danger: 'bg-red-600 text-white font-semibold before:bg-red-800 disabled:bg-red-100 disabled:text-red-700',
  // For dark (forest / photo) surfaces only: lime, white sweeps in
  lime: 'bg-lime text-forest-950 font-bold before:bg-white',
  // For dark surfaces: outlined, lime sweeps in and the label turns dark
  onDark:
    'text-white font-semibold shadow-[inset_0_0_0_1px_rgb(255_255_255/0.35)] before:bg-lime enabled:hover:text-forest-950 enabled:hover:shadow-[inset_0_0_0_1px_var(--color-lime)]',
};

/** The sweep layer shared by every variant: starts collapsed at the left edge, fills on hover */
const sweepClass =
  'relative isolate overflow-hidden before:absolute before:inset-0 before:-z-10 before:origin-left before:scale-x-0 before:rounded-[inherit] before:transition-transform before:duration-300 before:ease-[cubic-bezier(0.2,0.8,0.2,1)] enabled:hover:before:scale-x-100 enabled:focus-visible:before:scale-x-100';

const buttonSizes: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1.5',
  sm: 'h-8 px-3.5 text-[13px] gap-1.5',
  md: 'h-10 px-5 text-sm gap-2',
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  kbd?: string;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'sm',
  icon: Icon,
  iconRight: IconRight,
  kbd,
  className,
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    className={cx(
      'group/btn inline-flex items-center justify-center rounded-md tracking-[-0.005em] whitespace-nowrap select-none transition-[background-color,box-shadow,color] duration-200 active:translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:active:translate-y-0 disabled:active:scale-100',
      sweepClass,
      buttonVariants[variant],
      buttonSizes[size],
      className
    )}
    {...rest}
  >
    {Icon && <Icon className={size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} strokeWidth={2} aria-hidden />}
    {children}
    {IconRight && <IconRight className="w-3.5 h-3.5 opacity-70 transition-transform duration-300 group-hover/btn:translate-x-0.5" aria-hidden />}
    {kbd && (
      <kbd
        aria-hidden
        className={cx(
          'ml-1 hidden sm:inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-sm px-1 font-mono text-[10.5px] font-medium',
          variant === 'dark' || variant === 'danger'
            ? 'bg-white/12 text-white/75'
            : variant === 'primary' || variant === 'onDark'
            ? 'bg-white/12 text-white/75 transition-colors group-hover/btn:bg-forest-950/10 group-hover/btn:text-forest-950/70'
            : variant === 'secondary'
            ? 'bg-zinc-900/[0.06] text-zinc-500 transition-colors group-hover/btn:bg-white/15 group-hover/btn:text-white/80'
            : 'bg-zinc-900/[0.06] text-zinc-500'
        )}
      >
        {kbd}
      </kbd>
    )}
  </button>
);

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; size?: 'xs' | 'sm' | 'md' }
> = ({ icon: Icon, label, className, size = 'sm', ...rest }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={cx(
      'inline-flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-900/[0.06] transition-colors disabled:opacity-40 disabled:pointer-events-none',
      size === 'xs' ? 'w-7 h-7' : size === 'sm' ? 'w-8 h-8' : 'w-9 h-9',
      className
    )}
    {...rest}
  >
    <Icon className="w-4 h-4" aria-hidden />
  </button>
);

export const Kbd: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <kbd
    className={cx(
      'inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-white px-1.5 font-mono text-[10.5px] text-zinc-500 shadow-card',
      className
    )}
  >
    {children}
  </kbd>
);

/* ======================================================================
 * Surfaces and headings
 * Cards are reserved for things that are one object (a record, a programme).
 * Groups of content use Section: an open area under a rule.
 * ====================================================================== */

/** The house mark: a short slanted lime flash, like a kit stripe. Decorative. */
export const Stripe: React.FC<{ className?: string }> = ({ className }) => (
  <span aria-hidden className={cx('inline-block w-[5px] h-3 -skew-x-[18deg] bg-lime shadow-[inset_0_0_0_1px_rgb(76_106_11/0.35)] shrink-0', className)} />
);

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...rest }) => (
  <div className={cx('bg-white rounded-xl shadow-card', className)} {...rest} />
);

export const CardHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  id?: string;
}> = ({ title, description, action, className, id }) => (
  <div className={cx('flex items-start justify-between gap-4 px-5 pt-4 pb-3', className)}>
    <div className="min-w-0">
      <h2 id={id} className="text-[16px] font-semibold tracking-[-0.01em] text-zinc-900 flex items-center gap-2">
        {title}
      </h2>
      {description && <p className="text-[13px] text-zinc-500 mt-1">{description}</p>}
    </div>
    {action && <div className="shrink-0 flex flex-wrap items-center justify-end gap-2">{action}</div>}
  </div>
);

/* ----------------------------------------------------------------------
 * Headings. Four treatments, chosen by the weight of the content:
 *   editorial = a section that opens a part of the page: large title, a sentence under it
 *   featured  = sport and events: kit stripe, uppercase athletic title (use sparingly)
 *   compact   = a working block: title, a count badge, actions on the same line
 *   minimal   = inside a surface: small title, quiet description
 * ---------------------------------------------------------------------- */

type HeadingVariant = 'editorial' | 'featured' | 'compact' | 'minimal';

export const SectionHeading: React.FC<{
  variant?: HeadingVariant;
  title: React.ReactNode;
  kicker?: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  onDark?: boolean;
  id?: string;
  className?: string;
}> = ({ variant = 'compact', title, kicker, description, badge, actions, onDark, id, className }) => {
  const muted = onDark ? 'text-white/65' : 'text-zinc-500';
  const strong = onDark ? 'text-white' : 'text-zinc-900';
  const titleClass = {
    editorial: 'heading text-[30px] sm:text-[34px]',
    featured: 'display text-[26px] sm:text-[30px]',
    compact: 'text-[17px] font-semibold tracking-[-0.01em]',
    minimal: 'text-[14px] font-semibold tracking-[-0.005em]',
  }[variant];
  return (
    <div className={cx('flex flex-wrap justify-between gap-x-6 gap-y-3', variant === 'compact' || variant === 'minimal' ? 'items-center' : 'items-end', className)}>
      <div className="min-w-0 max-w-2xl">
        {kicker && (
          <p className={cx('mb-1.5 flex items-center gap-2', variant === 'featured' ? cx('eyebrow', onDark ? 'text-lime' : 'text-forest-600') : cx('text-[13px] font-medium', muted))}>
            {variant === 'featured' && <Stripe />}
            {kicker}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 id={id} className={cx(titleClass, strong)}>
            {title}
          </h2>
          {badge}
        </div>
        {description && <p className={cx(variant === 'editorial' ? 'mt-2 text-[14px] leading-relaxed' : 'mt-0.5 text-[13px]', muted)}>{description}</p>}
      </div>
      {actions && <div className="shrink-0 max-sm:w-full flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
};

/** A count next to a compact heading. */
export const CountBadge: React.FC<{ children: React.ReactNode; tone?: 'neutral' | 'red' | 'green' }> = ({ children, tone = 'neutral' }) => (
  <span
    className={cx(
      'num inline-flex items-center justify-center h-[22px] min-w-[22px] px-1.5 rounded-full text-[12px] font-semibold',
      tone === 'red' && 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-100',
      tone === 'green' && 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100',
      tone === 'neutral' && 'bg-zinc-100 text-zinc-600'
    )}
  >
    {children}
  </span>
);

/* Surfaces, from quiet to loud. Most content sits straight on the canvas. */
export const surfaceClass = {
  white: 'bg-white rounded-xl shadow-card',
  sage: 'bg-sage rounded-xl',
  forest: 'bg-forest-900 text-white rounded-xl',
} as const;

/** A content group: a heading in one of four treatments, on an optional surface. */
export const Section: React.FC<{
  title: React.ReactNode;
  variant?: HeadingVariant;
  kicker?: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  surface?: keyof typeof surfaceClass;
  children: React.ReactNode;
  className?: string;
  id?: string;
}> = ({ title, variant, kicker, description, badge, action, surface, children, className, id }) => (
  <section className={cx('min-w-0', surface && surfaceClass[surface], surface && 'p-5', className)} aria-labelledby={id}>
    <SectionHeading
      variant={variant || (surface ? 'minimal' : 'compact')}
      title={title}
      kicker={kicker}
      description={description}
      badge={badge}
      actions={action}
      onDark={surface === 'forest'}
      id={id}
    />
    <div className="mt-4">{children}</div>
  </section>
);

export const PageHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
}> = ({ title, description, actions, eyebrow }) => (
  <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between pb-4 border-b-2 border-zinc-900">
    <div className="min-w-0">
      {eyebrow && (
        <div className="eyebrow mb-1.5 text-zinc-500 flex items-center gap-2">
          <Stripe />
          {eyebrow}
        </div>
      )}
      <h1 className="display text-[38px] sm:text-[46px] text-zinc-900">{title}</h1>
      {description && <p className="text-sm text-zinc-600 mt-1.5 max-w-2xl">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

/* ======================================================================
 * Status: every status has a colour, an icon and a word
 * ====================================================================== */

export type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'orange' | 'dark';

const toneStyles: Record<Tone, string> = {
  neutral: 'bg-zinc-100 text-zinc-600 ring-zinc-300/70',
  dark: 'bg-zinc-900 text-white ring-zinc-900',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  orange: 'bg-amber-50 text-amber-700 ring-amber-100',
  red: 'bg-red-50 text-red-700 ring-red-100',
  blue: 'bg-sky-50 text-sky-700 ring-sky-100',
  violet: 'bg-zinc-100 text-zinc-700 ring-zinc-200',
};

export const Badge: React.FC<{
  tone?: Tone;
  icon?: LucideIcon | null;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', icon: Icon, dot = false, children, className }) => (
  <span
    className={cx(
      'inline-flex items-center gap-1 h-[22px] px-2 rounded-full text-[12px] font-semibold whitespace-nowrap ring-1 ring-inset',
      toneStyles[tone],
      className
    )}
  >
    {Icon && <Icon className="w-3 h-3 shrink-0" strokeWidth={2.5} aria-hidden />}
    {!Icon && dot && <span className="w-1.5 h-1.5 bg-current" aria-hidden />}
    {children}
  </span>
);

export const statusMeta = (status: string): { tone: Tone; icon: LucideIcon | null; label: string } => {
  const s = status.toLowerCase();
  if (['paid', 'delivered', 'fully paid', 'settled', 'paid in full'].includes(s)) return { tone: 'green', icon: Check, label: status };
  if (['active'].includes(s)) return { tone: 'green', icon: null, label: status };
  if (['partially paid', 'part paid'].includes(s)) return { tone: 'blue', icon: CircleDashed, label: status };
  if (['due today'].includes(s)) return { tone: 'amber', icon: Clock, label: status };
  if (['overdue'].includes(s)) return { tone: 'red', icon: AlertCircle, label: status };
  if (['cancelled', 'withdrawn'].includes(s)) return { tone: 'red', icon: XCircle, label: status };
  if (['upcoming', 'pending', 'open', 'generated', 'waitlisted'].includes(s)) return { tone: 'neutral', icon: Clock, label: status };
  if (['draft', 'completed'].includes(s)) return { tone: 'neutral', icon: MinusCircle, label: status };
  return { tone: 'neutral', icon: null, label: status };
};

export const toneForStatus = (status: string): Tone => statusMeta(status).tone;

/* ======================================================================
 * Form controls
 * ====================================================================== */

export const inputClass =
  'w-full h-9 rounded-md bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 shadow-[inset_0_0_0_1px_var(--color-zinc-300)] transition-shadow duration-150 hover:shadow-[inset_0_0_0_1px_var(--color-zinc-400)] focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--color-forest-600),0_0_0_3px_rgb(200_240_76/0.55)] disabled:bg-zinc-50 disabled:text-zinc-500 aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_var(--color-red-600)]';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...rest }, ref) => <input ref={ref} className={cx(inputClass, className)} {...rest} />
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...rest }, ref) => (
  <textarea ref={ref} className={cx(inputClass, 'h-auto py-2 min-h-[72px] resize-y', className)} {...rest} />
));
Textarea.displayName = 'Textarea';

export { Select } from './Select';
export { CountUp } from './CountUp';
export { AgeBadge, CourtLines, SportBanner, SportIcon, SportTag, SquadSheet } from './sport';

export const Field: React.FC<{
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ label, hint, error, required, children, className }) => (
  <label className={cx('block', className)}>
    <span className="block text-[13px] font-semibold text-zinc-800 mb-1.5">
      {label}
      {required && <span className="text-zinc-500" aria-hidden> *</span>}
    </span>
    {children}
    {error ? (
      <span role="alert" className="flex items-center gap-1 text-xs text-red-700 mt-1.5">
        <AlertCircle className="w-3 h-3" aria-hidden /> {error}
      </span>
    ) : (
      hint && <span className="block text-xs text-zinc-500 mt-1.5">{hint}</span>
    )}
  </label>
);

export const SearchInput: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { containerClassName?: string }> = ({
  containerClassName,
  className,
  ...rest
}) => (
  <div className={cx('relative', containerClassName)}>
    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" aria-hidden />
    <input type="search" className={cx(inputClass, 'pl-9', className)} {...rest} />
  </div>
);

/* ======================================================================
 * Navigation within a view
 * ====================================================================== */

/** Filter switch: an outlined strip, the active segment filled charcoal. */
export const SegmentedTabs: React.FC<{
  items: { id: string; label: React.ReactNode; count?: number }[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  label?: string;
}> = ({ items, value, onChange, className, label }) => (
  <div
    role="tablist"
    aria-label={label}
    className={cx(
      'inline-flex items-stretch rounded-md bg-white shadow-[inset_0_0_0_1px_var(--color-zinc-300)] overflow-x-auto no-scrollbar max-w-full shrink-0',
      className
    )}
  >
    {items.map((item, i) => {
      const active = item.id === value;
      return (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.id)}
          className={cx(
            'h-8 px-3 text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors duration-150 first:rounded-l-md last:rounded-r-md',
            i > 0 && !active && 'shadow-[inset_1px_0_0_var(--color-zinc-200)]',
            active ? 'bg-ink text-white' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
          )}
        >
          {item.label}
          {item.count !== undefined && (
            <span className={cx('num text-[11px] min-w-4 text-center tracking-normal', active ? 'text-lime' : 'text-zinc-400')}>{item.count}</span>
          )}
        </button>
      );
    })}
  </div>
);

export const UnderlineTabs: React.FC<{
  items: { id: string; label: React.ReactNode; count?: number }[];
  value: string;
  onChange: (id: string) => void;
}> = ({ items, value, onChange }) => (
  <div role="tablist" className="flex items-center gap-6 border-b border-zinc-200 overflow-x-auto overflow-y-hidden no-scrollbar">
    {items.map((item) => {
      const active = item.id === value;
      return (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.id)}
          className={cx(
            'relative h-11 text-[14px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors',
            active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'
          )}
        >
          {item.label}
          {item.count !== undefined && <span className="num text-xs text-zinc-400 tracking-normal">{item.count}</span>}
          {active && <span className="absolute inset-x-0 bottom-0 h-[3px] bg-zinc-900" />}
        </button>
      );
    })}
  </div>
);

/* ======================================================================
 * Menus and tooltips
 * ====================================================================== */

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  hint?: string;
}

/** Row action menu: opens on click, closes on outside click or Escape, arrow keys move focus. */
export const ActionMenu: React.FC<{ items: MenuItem[]; label?: string; align?: 'left' | 'right'; trigger?: React.ReactNode }> = ({
  items,
  label = 'More actions',
  align = 'right',
  trigger,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus(), 0);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const els = [...(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') || [])];
    const i = els.indexOf(document.activeElement as HTMLButtonElement);
    els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus();
  };

  return (
    <div className="relative inline-flex" ref={ref} onClick={(e) => e.stopPropagation()}>
      {trigger ? (
        <span onClick={() => setOpen((v) => !v)}>{trigger}</span>
      ) : (
        <IconButton icon={MoreHorizontal} label={label} size="xs" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} />
      )}
      {open && (
        <div
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
          className={cx('absolute z-30 top-full mt-1 min-w-48 rounded-xl bg-white p-1 shadow-pop animate-pop-in', align === 'right' ? 'right-0' : 'left-0')}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.disabled ? item.hint : undefined}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={cx(
                  'w-full flex items-center gap-2.5 h-8 px-2.5 rounded-sm text-left text-[13px] outline-none transition-colors',
                  item.danger ? 'text-red-700 hover:bg-red-50 focus:bg-red-50' : 'text-zinc-700 hover:bg-zinc-100 focus:bg-zinc-100',
                  'disabled:text-zinc-500 disabled:hover:bg-transparent disabled:cursor-not-allowed'
                )}
              >
                {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden />}
                <span className="flex-1">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/** Hover / focus tooltip for small affordances. */
export const Tooltip: React.FC<{ content: React.ReactNode; children: React.ReactNode; className?: string }> = ({ content, children, className }) => (
  <span className={cx('relative inline-flex group/tip', className)}>
    {children}
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white opacity-0 translate-y-1 transition-[opacity,transform] duration-150 group-hover/tip:opacity-100 group-hover/tip:translate-y-0 group-focus-within/tip:opacity-100 group-focus-within/tip:translate-y-0"
    >
      {content}
    </span>
  </span>
);

/* ======================================================================
 * Data display
 * ====================================================================== */

// Neutral kit tones for people with no sport on record (staff, payers)
const avatarHues = [
  'bg-[#dfe7e1] text-[#163d2a]',
  'bg-[#e3e3dc] text-[#2c2f2b]',
  'bg-[#e6e0d2] text-[#4c3d17]',
  'bg-[#dde4ea] text-[#203a52]',
  'bg-[#ebe0da] text-[#5a2c1c]',
];

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/**
 * Athlete avatar. With a sport it becomes a kit plate: the sport's colour with condensed initials,
 * and a small badge carrying the sport's glyph so the sport never depends on colour alone.
 * Staff photos (src) stay round, like a staff ID.
 */
export const Avatar: React.FC<{ name: string; src?: string; sport?: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'; className?: string }> = ({
  name,
  src,
  sport,
  size = 'sm',
  className,
}) => {
  const [broken, setBroken] = React.useState(false);
  const sizes = { xs: 'w-5 h-5 text-[9px]', sm: 'w-7 h-7 text-[11px]', md: 'w-9 h-9 text-[13px]', lg: 'w-14 h-14 text-lg', xl: 'w-24 h-24 text-[34px]' };
  if (src && !broken) {
    return <img src={src} alt="" onError={() => setBroken(true)} className={cx('rounded-full object-cover shrink-0', sizes[size], className)} />;
  }
  const base = 'relative rounded-md inline-flex items-center justify-center font-extrabold condensed tracking-[0.01em] shrink-0 overflow-hidden';
  const badgeSizes = { xs: '', sm: 'w-3.5 h-3.5', md: 'w-4 h-4', lg: 'w-5 h-5', xl: 'w-8 h-8 -right-2 -bottom-2' };
  if (sport) {
    const meta = sportMeta(sport);
    return (
      <span className="relative inline-flex shrink-0" title={meta.label}>
        <span aria-hidden className={cx(base, 'text-white', sizes[size], className)} style={{ backgroundColor: meta.color }}>
          {initials(name)}
        </span>
        {size !== 'xs' && (
          <span
            aria-hidden
            className={cx('absolute -right-1 -bottom-1 rounded-full bg-white ring-2 ring-white inline-flex items-center justify-center shadow-[0_1px_2px_rgb(12_20_16/0.25)]', badgeSizes[size])}
            style={{ color: meta.color }}
          >
            <SportIcon sport={meta} className="w-[78%] h-[78%]" strokeWidth={2.2} />
          </span>
        )}
      </span>
    );
  }
  const hue = avatarHues[name.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % avatarHues.length];
  return (
    <span aria-hidden className={cx(base, sizes[size], hue, className)}>
      {initials(name)}
    </span>
  );
};

export const Progress: React.FC<{
  value: number;
  tone?: 'ink' | 'green' | 'amber' | 'red' | 'accent';
  className?: string;
  label?: string;
}> = ({ value, tone = 'ink', className, label }) => {
  const tones = { ink: 'bg-zinc-900', green: 'bg-emerald-600', amber: 'bg-amber-500', red: 'bg-red-500', accent: 'bg-forest-600' };
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cx('h-1 w-full min-w-0 rounded-full bg-zinc-200 overflow-hidden', className)}
    >
      <div className={cx('bar-sprint h-full rounded-full transition-[width] duration-500', tones[tone])} style={{ width: `${v}%` }} />
    </div>
  );
};

export const EmptyState: React.FC<{
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon: Icon, title, description, action, className }) => (
  <div className={cx('flex flex-col items-center justify-center text-center px-6 py-12', className)}>
    {Icon && <Icon className="w-5 h-5 text-zinc-400 mb-3" aria-hidden />}
    <p className="text-sm font-semibold text-zinc-900">{title}</p>
    {description && <p className="text-[13px] text-zinc-500 mt-1 max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <span aria-hidden className={cx('block rounded-sm bg-zinc-200/80 animate-shimmer', className)} />
);

/* Table building blocks: quiet heads, hairline rows; figures carry the weight */
export const tableClass = 'w-full text-left text-[13px]';
export const theadClass = 'text-zinc-500 border-b border-zinc-200';
export const thClass = 'px-3 h-10 text-[12px] font-medium whitespace-nowrap first:pl-5 last:pr-5';
export const tdClass = 'px-3 py-3 first:pl-5 last:pr-5 align-middle';
export const trClass = 'border-b border-zinc-200 last:border-0 transition-colors duration-150';
export const trClickable = 'cursor-pointer hover:bg-zinc-50';

export const Mono: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <span className={cx('font-mono text-xs text-zinc-500', className)}>{children}</span>
);

/** A metric cell for KPI strips inside list pages. */
export const Stat: React.FC<{
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'default' | 'red' | 'green';
  onClick?: () => void;
}> = ({ label, value, sub, tone = 'default', onClick }) => {
  const Comp: any = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} className={cx('text-left px-5 py-4 min-w-0 bg-white', onClick && 'hover:bg-zinc-50 transition-colors cursor-pointer')}>
      <div className="text-[13px] font-medium text-zinc-500 flex items-center gap-1.5">{label}</div>
      <div
        className={cx(
          'score mt-2 text-[28px] truncate',
          tone === 'red' ? 'text-red-700' : tone === 'green' ? 'text-emerald-700' : 'text-zinc-900'
        )}
      >
        {value}
      </div>
      {sub && <div className="text-xs text-zinc-500 mt-1.5 truncate">{sub}</div>}
    </Comp>
  );
};

export const Dot: React.FC<{ className?: string }> = ({ className }) => (
  <span aria-hidden className={cx('inline-block w-1 h-1 rounded-full bg-zinc-300 align-middle', className)} />
);
