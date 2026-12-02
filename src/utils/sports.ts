import type { Program, Student } from '../types';

/**
 * Sport identity: how each sport looks across the app (colour band, court drawing, photo, short code).
 * Sport is stored on each student; programmes take the sport most of their students play,
 * falling back to keywords in the programme name.
 */

export type CourtKind = 'pitch' | 'tennis' | 'badminton' | 'cricket' | 'pool' | 'track' | 'basketball';

export interface SportMeta {
  key: string;
  label: string;
  /** Three-letter code used on tags and avatars */
  code: string;
  /** Kit colour: bands, avatars, tags. All pass 4.5:1 with white text. */
  color: string;
  /** Pale wash of the same colour for light surfaces */
  tint: string;
  /** Lighter kit colour that reads on forest-green panels */
  bright: string;
  court: CourtKind;
  /** Unsplash photo id, or null to show the court drawing alone */
  photo: string | null;
}

const SPORTS: SportMeta[] = [
  { key: 'football', label: 'Football', code: 'FBL', color: '#22673f', tint: '#e5efe7', bright: '#74d39a', court: 'pitch', photo: 'photo-1431324155629-1a6deb1dec8d' },
  { key: 'tennis', label: 'Tennis', code: 'TEN', color: '#a8492a', tint: '#f6e7e0', bright: '#f2916a', court: 'tennis', photo: 'photo-1554068865-24cecd4e34b8' },
  { key: 'badminton', label: 'Badminton', code: 'BDM', color: '#2b5a85', tint: '#e5ecf3', bright: '#78b2ef', court: 'badminton', photo: 'photo-1626224583764-f87db24ac4ea' },
  { key: 'cricket', label: 'Cricket', code: 'CRK', color: '#7d6220', tint: '#f2ecdc', bright: '#e6c463', court: 'cricket', photo: 'photo-1540747913346-19e32dc3e97e' },
  { key: 'swimming', label: 'Swimming', code: 'SWM', color: '#1b6b80', tint: '#e2eff2', bright: '#66cbe0', court: 'pool', photo: 'photo-1530549387789-4c1017266635' },
  { key: 'athletics', label: 'Athletics', code: 'ATH', color: '#9b3d2c', tint: '#f4e6e2', bright: '#f2806b', court: 'track', photo: 'photo-1461896836934-ffe607ba8211' },
  { key: 'basketball', label: 'Basketball', code: 'BKB', color: '#a4521c', tint: '#f5e9df', bright: '#f4a25a', court: 'basketball', photo: 'photo-1546519638-68e109498ffc' },
];

const KEYWORDS: [RegExp, string][] = [
  [/football|soccer|\bfc\b|futsal/i, 'football'],
  [/tennis/i, 'tennis'],
  [/badminton|shuttle/i, 'badminton'],
  [/cricket/i, 'cricket'],
  [/swim|aquatic|pool/i, 'swimming'],
  [/athletic|track|sprint|marathon|running|field/i, 'athletics'],
  [/basketball|hoops/i, 'basketball'],
];

const GENERIC = (label: string): SportMeta => ({
  key: 'other',
  label: label || 'Multi-sport',
  code: (label || 'GEN').replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || 'GEN',
  color: '#3d4a43',
  tint: '#e9ebe7',
  bright: '#b9c6be',
  court: 'track',
  photo: null,
});

/** Sport meta for a free-text sport name ("Football", "Lawn tennis"...) */
export const sportMeta = (name?: string | null): SportMeta => {
  const text = (name || '').trim();
  const hit = KEYWORDS.find(([re]) => re.test(text));
  return (hit && SPORTS.find((s) => s.key === hit[1])) || GENERIC(text);
};

/** The sport a programme is for: the one most of its students play, else read from its name. */
export const programSport = (program: Pick<Program, 'id' | 'name' | 'description'>, students: Pick<Student, 'programId' | 'sport'>[] = []): SportMeta => {
  const tally = students
    .filter((s) => s.programId === program.id && s.sport)
    .reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.sport]: (acc[s.sport] || 0) + 1 }), {});
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) return sportMeta(top);
  const fromName = sportMeta(`${program.name} ${program.description || ''}`);
  return fromName.key === 'other' ? GENERIC('Multi-sport') : fromName;
};

export const sportPhoto = (sport: SportMeta, width = 800) =>
  sport.photo ? `https://images.unsplash.com/${sport.photo}?w=${width}&auto=format&fit=crop&q=70` : null;

/* ======================================================================
 * Age groups
 * ====================================================================== */

/** Age in whole years on a reference date (defaults to today) */
export const ageOn = (dob?: string, ref: Date = new Date()): number | null => {
  if (!dob) return null;
  const d = new Date(dob.slice(0, 10) + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  let age = ref.getFullYear() - d.getFullYear();
  const m = ref.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < d.getDate())) age--;
  return age;
};

const BANDS = [10, 12, 14, 16, 18, 21];

/** Competition age group: U10 … U21, then Senior. */
export const ageGroup = (dob?: string, ref?: Date): string | null => {
  const age = ageOn(dob, ref);
  if (age === null) return null;
  const band = BANDS.find((b) => age < b);
  return band ? `U${band}` : 'Senior';
};

export const AGE_GROUP_ORDER = [...BANDS.map((b) => `U${b}`), 'Senior'];
