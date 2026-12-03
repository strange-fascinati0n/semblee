export const ROLES = ['student', 'teacher', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const ACTIONS = [
  'profile.edit',
  'status.report',
  'location.share',
  'ring.dismiss',
  'plan.view',
  'hotline.view',
  'summary.view',
  'summary.names',
  'contact.view',
  'roster.view',
  'student.manage',
  'attendance.mark',
  'status.override',
  'missing.flag',
  'ring.send',
  'announcement.send',
  'location.view',
  'meetup.request',
  'meetup.review',
  'alert.manage',
  'plan.edit',
  'pin.manage',
  'hotline.edit',
  'teacher.manage',
  'settings.edit',
  'drill.view',
  'drill.start',
  'drill.confirm',
  'drill.report',
  'drill.review',
  'dashboard.view',
  'chat.use',
  'chat.review',
  'hazard.report',
  'hazard.view',
  'hazard.review',
] as const;
export type Action = (typeof ACTIONS)[number];

export type Actor = {
  id: string;
  role: Role;
  /** The class this teacher advises. */
  classId?: string | null;
  archivedAt?: Date | string | null;
};

export type Scope =
  { kind: 'own'; userId: string } | { kind: 'class'; classId: string } | { kind: 'all' };

export type PermissionContext = {
  /** Whether an alert is active now; contact and location views depend on it. */
  alertActive?: boolean;
};

type Rule = 'own' | 'class' | 'all' | 'everyone' | null;

const OWN_ONLY: Record<Role, Rule> = { student: 'own', teacher: 'own', admin: 'own' };
const EVERYONE: Record<Role, Rule> = {
  student: 'everyone',
  teacher: 'everyone',
  admin: 'everyone',
};
const CLASS_STAFF: Record<Role, Rule> = { student: null, teacher: 'class', admin: 'all' };
const ADMIN_ONLY: Record<Role, Rule> = { student: null, teacher: null, admin: 'all' };
const CLASS_STAFF_AND_OWN: Record<Role, Rule> = { student: 'own', teacher: 'class', admin: 'all' };

const TABLE: Record<Action, Record<Role, Rule>> = {
  'profile.edit': OWN_ONLY,
  'status.report': OWN_ONLY,
  'location.share': OWN_ONLY,
  'ring.dismiss': OWN_ONLY,
  'plan.view': EVERYONE,
  'hotline.view': EVERYONE,
  'summary.view': EVERYONE,
  'summary.names': EVERYONE,
  'contact.view': { student: 'own', teacher: 'own', admin: 'all' },
  'roster.view': CLASS_STAFF,
  'student.manage': CLASS_STAFF,
  'attendance.mark': CLASS_STAFF,
  'status.override': CLASS_STAFF,
  'missing.flag': CLASS_STAFF,
  'ring.send': CLASS_STAFF,
  'announcement.send': CLASS_STAFF,
  'location.view': CLASS_STAFF,
  'meetup.request': { student: null, teacher: 'class', admin: null },
  'meetup.review': ADMIN_ONLY,
  'alert.manage': ADMIN_ONLY,
  'plan.edit': ADMIN_ONLY,
  'pin.manage': ADMIN_ONLY,
  'hotline.edit': ADMIN_ONLY,
  'teacher.manage': ADMIN_ONLY,
  'settings.edit': ADMIN_ONLY,
  'drill.view': CLASS_STAFF,
  'drill.start': CLASS_STAFF,
  'drill.confirm': CLASS_STAFF,
  'drill.report': { student: 'own', teacher: null, admin: null },
  /** Reading post-drill reports; which drills and names is narrowed in drills/report.ts. */
  'drill.review': CLASS_STAFF,
  /** Home dashboard numbers: an adviser's own class, an admin's whole school. Students: none. */
  'dashboard.view': CLASS_STAFF,
  /** Messages; who may talk to whom is narrowed in chat/service.ts. */
  'chat.use': EVERYONE,
  /** Reading a reported chat you're not in. */
  'chat.review': ADMIN_ONLY,
  /** Filing a hazard report: students and advisers. Admins trigger alerts directly. */
  'hazard.report': { student: 'own', teacher: 'own', admin: null },
  /** Reading reports; an adviser's own reports are narrowed in hazards/queries.ts. */
  'hazard.view': CLASS_STAFF_AND_OWN,
  'hazard.review': ADMIN_ONLY,
};

/**
 * Whether the actor may perform the action. With no scope it answers "at any scope",
 * which is what the app uses to hide controls; the API always passes the real scope.
 */
export function can(
  user: Actor | null | undefined,
  action: Action,
  scope?: Scope,
  context: PermissionContext = {},
): boolean {
  if (!user || user.archivedAt) return false;
  const rule = TABLE[action][user.role];
  if (rule === null) return false;

  if (action === 'location.view' && !context.alertActive) return false;

  if (action === 'contact.view') {
    if (scope?.kind === 'own' && scope.userId === user.id) return true;
    if (user.role !== 'admin') return !scope;
    return Boolean(context.alertActive);
  }

  if (rule === 'everyone') return true;
  if (!scope) return true;

  if (rule === 'all') return true;
  if (rule === 'own') return scope.kind === 'own' && scope.userId === user.id;
  return scope.kind === 'class' && Boolean(user.classId) && scope.classId === user.classId;
}
