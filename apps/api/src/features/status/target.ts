import { and, eq } from 'drizzle-orm';
import type { Action } from '@semblee/shared';
import { getActiveAlert } from '@/features/alerts/active';
import { requireClassAccess, requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { schoolClass, studentProfile, user as userTable } from '@/server/db/schema';
import { HttpError, notFound } from '@/server/http';

/** The student, with the class-scope check for this action. Another school's student is missing. */
export async function requireStudent(request: Request, id: string, action: Action) {
  const viewer = await requireUser(request);
  const [profile] = await db
    .select({ profile: studentProfile, displayName: userTable.displayName })
    .from(studentProfile)
    .innerJoin(userTable, eq(userTable.id, studentProfile.userId))
    .innerJoin(schoolClass, eq(schoolClass.id, studentProfile.classId))
    .where(and(eq(studentProfile.userId, id), eq(schoolClass.schoolId, viewer.schoolId)));
  if (!profile) throw notFound();
  const actor = await requireClassAccess(request, action, profile.profile.classId);
  return { actor, student: { ...profile.profile, displayName: profile.displayName } };
}

export async function requireActiveAlert(schoolId: string) {
  const alert = await getActiveAlert(schoolId);
  if (!alert) throw new HttpError(409, 'no_alert', 'There is no active alert.');
  return alert;
}
