import { CreateTeacherInput, classDisplayName, type TeacherItem } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { freeUsername, temporaryPassword } from '@/features/accounts/service';
import { requireGradeAllowed } from '@/features/classes/rules';
import { createAccount } from '@/server/accounts';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { schoolClass, user } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  const admin = await requirePermission(request, 'teacher.manage');
  const rows = await db
    .select({ row: user, grade: schoolClass.grade, section: schoolClass.section })
    .from(user)
    .leftJoin(schoolClass, and(eq(schoolClass.adviserId, user.id), isNull(schoolClass.archivedAt)))
    .where(and(eq(user.role, 'teacher'), eq(user.schoolId, admin.schoolId)))
    .orderBy(user.displayName);
  const teachers: TeacherItem[] = rows.map(({ row, grade, section }) => ({
    id: row.id,
    displayName: row.displayName,
    username: row.username ?? '',
    className: grade && section ? classDisplayName(grade, section) : null,
    active: !row.archivedAt,
  }));
  return { teachers };
});

export const POST = route(async (request) => {
  const input = await readBody(request, CreateTeacherInput);
  // An existing class must be in the admin's school; the class scope checks that.
  const admin = await requirePermission(
    request,
    'teacher.manage',
    input.classId ? { kind: 'class', classId: input.classId } : undefined,
  );
  if (input.newClass) await requireGradeAllowed(admin.schoolId, input.newClass.grade);

  if ((await freeUsername(input.username)) !== input.username) {
    const free = await freeUsername(input.username);
    throw conflict(`That username is taken. Try ${free}.`, 'username_taken');
  }

  const password = temporaryPassword();
  const id = await createAccount({
    schoolId: admin.schoolId,
    username: input.username,
    displayName: input.displayName,
    role: 'teacher',
    password,
    mustChangePassword: true,
  });

  if (input.newClass) {
    await db
      .insert(schoolClass)
      .values({ ...input.newClass, adviserId: id, schoolId: admin.schoolId });
  } else if (input.classId) {
    await db
      .update(schoolClass)
      .set({ adviserId: id })
      .where(and(eq(schoolClass.id, input.classId), eq(schoolClass.schoolId, admin.schoolId)));
  }
  await classChanged(admin.schoolId, input.classId ?? null, 'summary');

  return {
    id,
    username: input.username,
    displayName: input.displayName,
    temporaryPassword: password,
  };
});
