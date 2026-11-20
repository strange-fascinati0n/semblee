import { BootstrapInput, DEFAULT_SCHOOL_ID, NATIONAL_HOTLINES } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { timingSafeEqual } from 'node:crypto';
import { env } from '@/env';
import { freeUsername } from '@/features/accounts/service';
import { createAccount } from '@/server/accounts';
import { db } from '@/server/db';
import { hotline, school, setting, user } from '@/server/db/schema';
import { conflict, forbidden, readBody, route } from '@/server/http';

function tokenMatches(request: Request): boolean {
  const expected = env.BOOTSTRAP_TOKEN;
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

async function hasAdmin(schoolId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.role, 'admin'), eq(user.schoolId, schoolId)));
  return Boolean(row);
}

/**
 * Owner only, with the bootstrap token. Without a school: the first school's first admin, refused
 * once it has one. With a school: creates the school, its settings and national hotlines, then
 * its first admin. A school whose admin creation failed can be given one by running it again.
 */
export const POST = route(async (request) => {
  if (!tokenMatches(request)) throw forbidden();
  const input = await readBody(request, BootstrapInput);

  let schoolId = DEFAULT_SCHOOL_ID;
  if (input.school) {
    const [existing] = await db
      .select({ id: school.id })
      .from(school)
      .where(eq(school.code, input.school.code));
    if (existing && (await hasAdmin(existing.id))) {
      throw conflict('A school with that code already exists.', 'school_exists');
    }
    if ((await freeUsername(input.username)) !== input.username) {
      throw conflict('That username is taken.', 'username_taken');
    }
    const fields = input.school;
    schoolId =
      existing?.id ??
      (await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(school)
          .values({
            name: fields.name,
            code: fields.code,
            grades: fields.grades,
            evacuationArea: fields.evacuationArea,
          })
          .returning({ id: school.id });
        const id = created!.id;
        await tx.insert(setting).values({ schoolId: id });
        await tx
          .insert(hotline)
          .values(NATIONAL_HOTLINES.map((item, i) => ({ ...item, sortOrder: i, schoolId: id })));
        return id;
      }));
  } else if (await hasAdmin(DEFAULT_SCHOOL_ID)) {
    throw conflict('An admin already exists.', 'already_bootstrapped');
  }

  await createAccount({
    schoolId,
    username: input.username,
    displayName: input.displayName,
    role: 'admin',
    password: input.password,
    mustChangePassword: false,
  });
  return { ok: true };
});
