import { eq } from 'drizzle-orm';
import type { Action } from '@semblee/shared';
import { getActiveAlert } from '@/features/alerts/active';
import { requireClassAccess } from '@/server/authz';
import { db } from '@/server/db';
import { studentProfile, user as userTable } from '@/server/db/schema';
import { HttpError, notFound } from '@/server/http';

/** The student, with the class-scope check for this action. */
export async function requireStudent(request: Request, id: string, action: Action) {
  const [profile] = await db
    .select({ profile: studentProfile, displayName: userTable.displayName })
    .from(studentProfile)
    .innerJoin(userTable, eq(userTable.id, studentProfile.userId))
    .where(eq(studentProfile.userId, id));
  if (!profile) throw notFound();
  const actor = await requireClassAccess(request, action, profile.profile.classId);
  return { actor, student: { ...profile.profile, displayName: profile.displayName } };
}

export async function requireActiveAlert() {
  const alert = await getActiveAlert();
  if (!alert) throw new HttpError(409, 'no_alert', 'There is no active alert.');
  return alert;
}
