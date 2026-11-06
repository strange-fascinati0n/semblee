import { CreateTeacherInput, classDisplayName, type TeacherItem } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { freeUsername, temporaryPassword } from '@/features/accounts/service';
import { createAccount } from '@/server/accounts';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { schoolClass, user } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  await requirePermission(request, 'teacher.manage');
  const rows = await db
    .select({ row: user, grade: schoolClass.grade, section: schoolClass.section })
    .from(user)
    .leftJoin(
      schoolClass,
      and(eq(schoolClass.adviserId, user.id), isNull(schoolClass.archivedAt)),
    )
    .where(eq(user.role, 'teacher'))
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
  await requirePermission(request, 'teacher.manage');
  const input = await readBody(request, CreateTeacherInput);

  if ((await freeUsername(input.username)) !== input.username) {
    const free = await freeUsername(input.username);
    throw conflict(`That username is taken. Try ${free}.`, 'username_taken');
  }

  const password = temporaryPassword();
  const id = await createAccount({
    username: input.username,
    displayName: input.displayName,
    role: 'teacher',
    password,
    mustChangePassword: true,
  });

  if (input.newClass) {
    await db.insert(schoolClass).values({ ...input.newClass, adviserId: id });
  } else if (input.classId) {
    await db.update(schoolClass).set({ adviserId: id }).where(eq(schoolClass.id, input.classId));
  }
  await classChanged(input.classId ?? null, 'summary');

  return {
    id,
    username: input.username,
    displayName: input.displayName,
    temporaryPassword: password,
  };
});
