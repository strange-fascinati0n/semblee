import { GRADE_NOT_ALLOWED, isGradeAllowed } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { db } from '@/server/db';
import { user } from '@/server/db/schema';
import { HttpError, notFound } from '@/server/http';
import { getSchool } from '@/server/school';

/** Zod accepts any grade 1-12; the school's own list decides. */
export async function requireGradeAllowed(schoolId: string, grade: number): Promise<void> {
  if (!isGradeAllowed(await getSchool(schoolId), grade)) {
    throw new HttpError(400, 'grade_not_allowed', GRADE_NOT_ALLOWED);
  }
}

/** An adviser must be a teacher at the same school; anyone else answers as not found. */
export async function requireOwnTeacher(teacherId: string, schoolId: string): Promise<void> {
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.id, teacherId), eq(user.role, 'teacher'), eq(user.schoolId, schoolId)));
  if (!row) throw notFound();
}
