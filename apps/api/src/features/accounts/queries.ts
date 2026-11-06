import type { Role } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/server/db';
import { schoolClass, studentProfile } from '@/server/db/schema';

/** The teacher's advisory class, or the class a student belongs to. Null for admins. */
export async function advisoryClassId(userId: string, role: Role): Promise<string | null> {
  if (role === 'teacher') {
    const [row] = await db
      .select({ id: schoolClass.id })
      .from(schoolClass)
      .where(and(eq(schoolClass.adviserId, userId), isNull(schoolClass.archivedAt)));
    return row?.id ?? null;
  }
  if (role === 'student') {
    const [row] = await db
      .select({ id: studentProfile.classId })
      .from(studentProfile)
      .where(eq(studentProfile.userId, userId));
    return row?.id ?? null;
  }
  return null;
}
