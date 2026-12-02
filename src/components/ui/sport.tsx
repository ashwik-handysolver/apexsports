import React, { useState } from 'react';
import { CourtKind, SportMeta, ageGroup, sportPhoto } from '../../utils/sports';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ======================================================================
 * Court line drawings: the sport's own markings as a quiet texture.
 * Drawn in currentColor so the caller sets the tint.
 * ====================================================================== */

const courts: Record<CourtKind, React.ReactNode> = {
  pitch: (
    <>
      <rect x="10" y="10" width="280" height="160" />
      <line x1="150" y1="10" x2="150" y2="170" />
      <circle cx="150" cy="90" r="26" />
      <circle cx="150" cy="90" r="1.6" fill="currentColor" />
      <rect x="10" y="46" width="44" height="88" />
      <rect x="10" y="70" width="16" height="40" />
      <rect x="246" y="46" width="44" height="88" />
      <rect x="274" y="70" width="16" height="40" />
      <path d="M54 76a18 18 0 0 1 0 28M246 76a18 18 0 0 0 0 28" />
    </>
  ),
  tennis: (
    <>
      <rect x="20" y="30" width="260" height="120" />
      <line x1="20" y1="45" x2="280" y2="45" />
      <line x1="20" y1="135" x2="280" y2="135" />
      <line x1="80" y1="45" x2="80" y2="135" />
      <line x1="220" y1="45" x2="220" y2="135" />
      <line x1="80" y1="90" x2="220" y2="90" />
      <line x1="150" y1="22" x2="150" y2="158" strokeWidth="2.2" />
      <line x1="20" y1="90" x2="26" y2="90" />
      <line x1="274" y1="90" x2="280" y2="90" />
    </>
  ),
  badminton: (
    <>
      <rect x="20" y="31" width="260" height="118" />
      <line x1="20" y1="40" x2="280" y2="40" />
      <line x1="20" y1="140" x2="280" y2="140" />
      <line x1="112" y1="31" x2="112" y2="149" />
      <line x1="188" y1="31" x2="188" y2="149" />
      <line x1="35" y1="31" x2="35" y2="149" />
      <line x1="265" y1="31" x2="265" y2="149" />
      <line x1="20" y1="90" x2="112" y2="90" />
      <line x1="188" y1="90" x2="280" y2="90" />
      <line x1="150" y1="24" x2="150" y2="156" strokeWidth="2.2" />
    </>
  ),
  cricket: (
    <>
      <ellipse cx="150" cy="90" rx="136" ry="80" />
      <ellipse cx="150" cy="90" rx="72" ry="46" strokeDasharray="3 4" />
      <rect x="138" y="66" width="24" height="48" />
      <line x1="134" y1="72" x2="166" y2="72" />
      <line x1="134" y1="108" x2="166" y2="108" />
    </>
  ),
  pool: (
    <>
      <rect x="14" y="14" width="272" height="152" />
      {[33, 52, 71, 90, 109, 128, 147].map((y) => (
        <line key={y} x1="14" y1={y} x2="286" y2={y} strokeDasharray="6 5" />
      ))}
      {[23.5, 42.5, 61.5, 80.5, 99.5, 118.5, 137.5, 156.5].map((y) => (
        <path key={y} d={`M40 ${y}h220M40 ${y - 4}v8M260 ${y - 4}v8`} strokeOpacity="0.55" />
      ))}
    </>
  ),
  track: (
    <>
      <rect x="14" y="16" width="272" height="148" rx="74" />
      <rect x="30" y="32" width="240" height="116" rx="58" />
      <rect x="46" y="48" width="208" height="84" rx="42" />
      <rect x="62" y="64" width="176" height="52" rx="26" />
      <line x1="150" y1="16" x2="150" y2="64" />
    </>
  ),
  basketball: (
    <>
      <rect x="14" y="20" width="272" height="140" />
      <line x1="150" y1="20" x2="150" y2="160" />
      <circle cx="150" cy="90" r="20" />
      <rect x="14" y="68" width="56" height="44" />
      <rect x="230" y="68" width="56" height="44" />
      <circle cx="70" cy="90" r="18" />
      <circle cx="230" cy="90" r="18" />
      <path d="M14 34h24a64 64 0 0 1 0 112H14M286 34h-24a64 64 0 0 0 0 112h24" />
    </>
  ),
};

export const CourtLines: React.FC<{ kind: CourtKind; className?: string; strokeWidth?: number }> = ({ kind, className, strokeWidth = 1.2 }) => (
  <svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth={strokeWidth} aria-hidden className={className}>
    {courts[kind]}
  </svg>
);

/* ======================================================================
 * Sport banner: verified photo, toned toward the kit colour, with the
 * court drawing underneath as the fallback when the photo cannot load.
 * ====================================================================== */

export const SportBanner: React.FC<{
  sport: SportMeta;
  className?: string;
  children?: React.ReactNode;
  photo?: boolean;
  width?: number;
  /** How strongly the bottom darkens for text on top */
  scrim?: 'none' | 'soft' | 'strong';
  /** Tone the photo toward the kit colour */
  tone?: boolean;
}> = ({ sport, className, children, photo = true, width = 800, scrim = 'soft', tone = true }) => {
  const [broken, setBroken] = useState(false);
  const src = photo ? sportPhoto(sport, width) : null;
  const scrims = {
    none: '',
    soft: 'linear-gradient(to top, rgb(7 22 15 / 0.9), rgb(7 22 15 / 0.6) 38%, rgb(7 22 15 / 0.12) 72%)',
    strong: 'linear-gradient(to top, rgb(7 22 15 / 0.94), rgb(7 22 15 / 0.7) 55%, rgb(7 22 15 / 0.45))',
  };
  return (
    <div className={cx(/\b(absolute|fixed)\b/.test(className || '') ? '' : 'relative', 'overflow-hidden isolate', className)} style={{ backgroundColor: sport.color }}>
      <CourtLines kind={sport.court} className="absolute inset-0 w-full h-full text-white/30" />
      {src && !broken && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
          className="absolute inset-0 w-full h-full object-cover saturate-[0.8] contrast-[1.05] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      )}
      {/* Kit-colour tone keeps photos from different sources feeling like one set */}
      {tone && src && !broken && <div className="absolute inset-0 mix-blend-multiply opacity-30" style={{ backgroundColor: sport.color }} aria-hidden />}
      {scrim !== 'none' && <div className="absolute inset-0" style={{ backgroundImage: scrims[scrim] }} aria-hidden />}
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
};

/* ======================================================================
 * Squad sheet: places as a team sheet, one mark per place, filled for each
 * athlete signed up. Large squads fall back to a plain bar.
 * ====================================================================== */

export const SquadSheet: React.FC<{ filled: number; total: number; color: string; className?: string }> = ({ filled, total, color, className }) => {
  const label = `${filled} of ${total} places filled`;
  if (total <= 0 || total > 40) {
    const pct = total > 0 ? Math.min(100, (filled / total) * 100) : 0;
    return (
      <div role="img" aria-label={label} className={cx('h-1 w-full bg-zinc-200 overflow-hidden', className)}>
        <div className="h-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    );
  }
  return (
    <div className={cx('flex flex-wrap gap-[3px]', className)} role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cx('tick-in w-[7px] h-3 -skew-x-[10deg] rounded-[1px]', i >= filled && 'bg-zinc-200')}
          style={{ animationDelay: `${i * 25}ms`, ...(i < filled ? { backgroundColor: color } : {}) }}
        />
      ))}
    </div>
  );
};

/* ======================================================================
 * Tags
 * ====================================================================== */

/* Line glyphs, one per sport, drawn at the interface icon weight */
const glyphs: Record<string, React.ReactNode> = {
  football: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7.6 3.3 2.4-1.2 3.9H9.9L8.7 10z" />
      <path d="M12 7.6V3.2M15.3 10l4.2-1.4M14.1 13.9l2.6 3.6M9.9 13.9l-2.6 3.6M8.7 10 4.5 8.6" />
    </>
  ),
  tennis: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8" />
    </>
  ),
  badminton: (
    <>
      <path d="M8.6 15.4 4.2 6.6l4.9-2.4 6.3 11.2" />
      <path d="M6.6 5.4 11 14M9.1 4.3l3.4 9.9" />
      <circle cx="13.6" cy="17.4" r="3.1" />
    </>
  ),
  cricket: (
    <>
      <path d="m4 20 3-3M7 17l9.5-9.5 3 3L10 20H7z" />
      <circle cx="18" cy="18" r="2.2" />
    </>
  ),
  swimming: (
    <>
      <path d="M2 17c2 0 2-1.5 4-1.5S8 17 10 17s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 21c2 0 2-1.5 4-1.5S8 21 10 21s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5" />
      <circle cx="16.5" cy="6.5" r="2" />
      <path d="m5 13 4.5-4 3 2.5L16 10" />
    </>
  ),
  athletics: (
    <>
      <circle cx="14.5" cy="4.5" r="2" />
      <path d="m7 21 3.5-5 3 2V13l-3-3-3 2M13.5 13l3.5-1 2 3M10.5 10 13 7.5l3 2.5" />
    </>
  ),
  basketball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3v18M5.6 5.6c3 2.6 3 10.2 0 12.8M18.4 5.6c-3 2.6-3 10.2 0 12.8" />
    </>
  ),
  other: (
    <>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" />
    </>
  ),
};

/** The sport's line glyph: football, shuttlecock, tennis ball… */
export const SportIcon: React.FC<{ sport: SportMeta; className?: string; strokeWidth?: number }> = ({ sport, className, strokeWidth = 1.7 }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
    {glyphs[sport.key] || glyphs.other}
  </svg>
);

/** Sport label. Plain and on-dark tags carry the kit-colour flash; solid tags carry the sport glyph. */
export const SportTag: React.FC<{ sport: SportMeta; variant?: 'plain' | 'solid' | 'onDark'; className?: string; short?: boolean }> = ({
  sport,
  variant = 'plain',
  className,
  short,
}) => (
  <span
    className={cx(
      'eyebrow inline-flex items-center gap-1.5 whitespace-nowrap',
      variant === 'solid' && 'h-[22px] pl-1.5 pr-2 rounded-md text-white',
      variant === 'onDark' && 'text-white/90',
      variant === 'plain' && 'text-zinc-700',
      className
    )}
    style={variant === 'solid' ? { backgroundColor: sport.color } : undefined}
    title={sport.label}
  >
    {variant !== 'solid' && (
      <span
        aria-hidden
        className={cx('w-2 h-2.5 -skew-x-[14deg] shrink-0', variant === 'onDark' && 'ring-1 ring-white/50')}
        style={{ backgroundColor: sport.color }}
      />
    )}
    {variant === 'solid' && <SportIcon sport={sport} className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />}
    {short ? sport.code : sport.label}
  </span>
);

/** Competition age group (U14, U16…) as an outlined plate. Pass a group or a date of birth. */
export const AgeBadge: React.FC<{ group?: string | null; dob?: string; className?: string; onDark?: boolean }> = ({ group, dob, className, onDark }) => {
  const g = group ?? ageGroup(dob);
  if (!g) return null;
  return (
    <span
      title={`Age group ${g}`}
      className={cx(
        'num inline-flex items-center justify-center h-5 min-w-[34px] px-1.5 rounded-md text-[12px] font-semibold tracking-[0.02em] condensed',
        onDark ? 'text-white ring-1 ring-inset ring-white/45' : 'text-zinc-800 ring-1 ring-inset ring-zinc-400 bg-white',
        className
      )}
    >
      {g}
    </span>
  );
};

