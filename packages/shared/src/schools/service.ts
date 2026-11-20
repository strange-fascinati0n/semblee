import { suggestStudentUsername } from '../accounts/service';
import type { Role } from '../permissions';

/** Taguig Science High School: the first school, and the column default for older rows. */
export const DEFAULT_SCHOOL_ID = '5c1f0a6e-7d1b-4a8e-9f3c-2b6d4e8a1c01';

export const GRADE_NOT_ALLOWED = 'That grade isn’t set up for your school.';

export function isGradeAllowed(school: { grades: readonly number[] }, grade: number): boolean {
  return Number.isInteger(grade) && grade >= 1 && grade <= 12 && school.grades.includes(grade);
}

/** A record from another school answers exactly like a missing one. */
export function sameSchool(
  recordSchoolId: string | null | undefined,
  actorSchoolId: string,
): 'allowed' | 'not_found' {
  return recordSchoolId && recordSchoolId === actorSchoolId ? 'allowed' : 'not_found';
}

/** An alert only counts as active for the school it belongs to. */
export function isActiveAlertFor(
  alert: { schoolId: string; state: string } | null | undefined,
  schoolId: string,
): boolean {
  return Boolean(alert && alert.state === 'active' && alert.schoolId === schoolId);
}

const USERNAME_MAX = 40;

/** New usernames start with the school code, e.g. srcc.jdelacruz. */
export function schoolUsername(code: string, base: string): string {
  if (!base) return '';
  return `${code}.${base}`.slice(0, USERNAME_MAX).replace(/\.+$/, '');
}

export function suggestUsername(code: string, firstName: string, lastName: string): string {
  return schoolUsername(code, suggestStudentUsername(firstName, lastName));
}

export type SchoolChannelKind = 'summary' | 'admin' | 'plan';

export function schoolChannel(schoolId: string, kind: SchoolChannelKind): string {
  return `school:${schoolId}:${kind}`;
}

/** The names apps built before schools existed listen on; only the first school uses them. */
export const LEGACY_CHANNELS: Record<SchoolChannelKind, string> = {
  summary: 'school:summary',
  admin: 'admin',
  plan: 'plan',
};

export function classChannel(classId: string): string {
  return `class:${classId}`;
}

type ChannelUser = { role: Role; classId: string | null; schoolId: string };

/** What this app build subscribes to. Students hold no live connection. */
export function subscribeChannels(user: ChannelUser): string[] {
  if (user.role === 'student') return [];
  const names = [schoolChannel(user.schoolId, 'summary'), schoolChannel(user.schoolId, 'plan')];
  if (user.role === 'admin') names.push(schoolChannel(user.schoolId, 'admin'));
  if (user.role === 'teacher' && user.classId) names.push(classChannel(user.classId));
  return names;
}

/** What the realtime token allows: today's names, plus the legacy ones for the first school. */
export function channelsFor(user: ChannelUser): string[] {
  const names = subscribeChannels(user);
  if (names.length === 0 || user.schoolId !== DEFAULT_SCHOOL_ID) return names;
  const legacy = [LEGACY_CHANNELS.summary, LEGACY_CHANNELS.plan];
  if (user.role === 'admin') legacy.push(LEGACY_CHANNELS.admin);
  return [...names, ...legacy];
}

/** Channels to publish a school-wide change on. */
export function publishChannels(schoolId: string, kinds: SchoolChannelKind[]): string[] {
  const names = kinds.map((kind) => schoolChannel(schoolId, kind));
  if (schoolId === DEFAULT_SCHOOL_ID) names.push(...kinds.map((kind) => LEGACY_CHANNELS[kind]));
  return names;
}

/** A new school starts with these; its admin adds local numbers. */
export const NATIONAL_HOTLINES: { name: string; number: string; description: string }[] = [
  { name: 'National Emergency Hotline', number: '911', description: 'Police, fire and ambulance' },
  { name: 'Philippine Red Cross', number: '143', description: 'Emergency and ambulance' },
];
