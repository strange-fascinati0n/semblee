import {
  can,
  firstSignInGate,
  type Action,
  type Actor,
  type Role,
  type Scope,
} from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { auth } from './auth';
import { db } from './db';
import { HttpError, forbidden, notFound } from './http';
import { schoolClass, user as userTable } from './db/schema';
import { advisoryClassId } from '@/features/accounts/queries';
import { hasActiveAlert } from '@/features/alerts/active';

export type CurrentUser = Actor & {
  username: string;
  displayName: string;
  classId: string | null;
  mustChangePassword: boolean;
  consentAcceptedAt: Date | null;
  /** Always from the signed-in user, never from the request. */
  schoolId: string;
};

async function loadUser(request: Request): Promise<CurrentUser> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) throw new HttpError(401, 'unauthorized', 'Please sign in.');

  const [row] = await db.select().from(userTable).where(eq(userTable.id, session.user.id));
  if (!row || row.archivedAt) throw new HttpError(401, 'unauthorized', 'Please sign in.');

  const role = row.role as Role;
  return {
    id: row.id,
    role,
    username: row.username ?? '',
    displayName: row.displayName,
    archivedAt: row.archivedAt,
    classId: await advisoryClassId(row.id, role),
    mustChangePassword: row.mustChangePassword,
    consentAcceptedAt: row.consentAcceptedAt,
    schoolId: row.schoolId,
  };
}

/** Signed in, with the first sign-in steps done. Every protected route starts here. */
export async function requireUser(request: Request): Promise<CurrentUser> {
  const user = await loadUser(request);
  const gate = firstSignInGate(user);
  if (gate) throw new HttpError(403, gate, 'Finish setting up your account first.');
  return user;
}

/** For the routes a user needs before the gate opens: me, consent and change password. */
export const requireUserBeforeGate = loadUser;

export async function requirePermission(
  request: Request,
  action: Action,
  scope?: Scope,
): Promise<CurrentUser> {
  const user = await requireUser(request);
  if (scope?.kind === 'class') await requireOwnSchoolClass(scope.classId, user.schoolId);
  const alertActive =
    action === 'contact.view' || action === 'location.view'
      ? await hasActiveAlert(user.schoolId)
      : false;
  if (!can(user, action, scope, { alertActive })) throw forbidden();
  return user;
}

/**
 * "All" means all within the actor's school: a class from another school, or one that doesn't
 * exist, answers as not found before any permission check, for admins too.
 */
async function requireOwnSchoolClass(classId: string, schoolId: string): Promise<void> {
  const valid = /^[0-9a-f-]{36}$/i.test(classId);
  const [row] = valid
    ? await db
        .select({ id: schoolClass.id })
        .from(schoolClass)
        .where(and(eq(schoolClass.id, classId), eq(schoolClass.schoolId, schoolId)))
    : [];
  if (!row) throw notFound();
}

/** Class-scoped actions: the teacher of this class, or any admin of its school. */
export function requireClassAccess(request: Request, action: Action, classId: string) {
  return requirePermission(request, action, { kind: 'class', classId });
}
