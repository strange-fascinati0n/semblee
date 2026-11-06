import type { Actor, Role } from '../permissions';

const WORDS = [
  'river',
  'mango',
  'cloud',
  'tiger',
  'lemon',
  'stone',
  'maple',
  'ocean',
  'pearl',
  'eagle',
  'coral',
  'bamboo',
  'sunny',
  'forest',
  'candle',
  'rocket',
  'silver',
  'garden',
  'planet',
  'violet',
  'orange',
  'breeze',
  'meadow',
  'summer',
  'harbor',
  'island',
  'lantern',
  'mountain',
  'sparrow',
  'thunder',
];

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Student form: firstname.lastname. */
export function suggestStudentUsername(firstName: string, lastName: string): string {
  return [slug(firstName), slug(lastName)].filter(Boolean).join('.');
}

const HONORIFICS = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'sir', 'maam', 'nurse', 'prof']);

/** Teacher form: first initial plus surname, e.g. "Juan Reyes" becomes jreyes. */
export function suggestTeacherUsername(displayName: string): string {
  const parts = displayName
    .split(/\s+/)
    .map(slug)
    .filter((part) => part && !HONORIFICS.has(part));
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]![0]}${parts[parts.length - 1]}`;
}

/** The base if free, else the base with the lowest free number from 2 up. */
export function withUsernameSuffix(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}${n}`)) n += 1;
  return `${base}${n}`;
}

/** Two words and two digits. `random` returns a value in [0, 1). */
export function generateTemporaryPassword(random: () => number): string {
  const word = () => WORDS[Math.floor(random() * WORDS.length)]!;
  const digits = String(Math.floor(random() * 100)).padStart(2, '0');
  return `${word()}-${word()}-${digits}`;
}

export const TEMP_PASSWORD_PATTERN = /^[a-z]+-[a-z]+-\d{2}$/;

export const PASSWORD_RULES = [
  'At least 8 characters',
  'At least one letter',
  'At least one number',
];

export function isValidNewPassword(password: string): boolean {
  return password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password);
}

export type ManagedUser = { id: string; role: Role; classId: string | null };

/** Who may create, reset or deactivate whom. */
export function canManageUser(actor: Actor | null, target: ManagedUser): boolean {
  if (!actor || actor.archivedAt) return false;
  if (actor.id === target.id) return false;
  if (actor.role === 'admin') return target.role !== 'admin';
  if (actor.role === 'teacher') {
    return target.role === 'student' && Boolean(actor.classId) && actor.classId === target.classId;
  }
  return false;
}

export type GateUser = {
  consentAcceptedAt: Date | string | null;
  mustChangePassword: boolean;
  archivedAt?: Date | string | null;
};

export type GateError = 'consent_required' | 'password_change_required';

/** First sign-in order: consent, then the forced password change. */
export function firstSignInGate(user: GateUser): GateError | null {
  if (!user.consentAcceptedAt) return 'consent_required';
  if (user.mustChangePassword) return 'password_change_required';
  return null;
}

export function deactivatedMessage(role: Role): string {
  return role === 'student'
    ? 'This account is turned off. Ask your adviser.'
    : 'This account is turned off. Ask the health office.';
}

export function internalEmail(username: string): string {
  return `${username}@users.semblee.invalid`;
}

export function classDisplayName(grade: number, section: string): string {
  return `${grade}-${section}`;
}
