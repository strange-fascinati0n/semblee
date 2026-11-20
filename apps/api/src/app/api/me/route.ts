import type { Me } from '@semblee/shared';
import { classDisplayName } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { requireUserBeforeGate } from '@/server/authz';
import { db } from '@/server/db';
import { schoolClass } from '@/server/db/schema';
import { route } from '@/server/http';
import { getSchool } from '@/server/school';

export const GET = route(async (request): Promise<Me> => {
  const user = await requireUserBeforeGate(request);
  const [found] = user.classId
    ? await db.select().from(schoolClass).where(eq(schoolClass.id, user.classId))
    : [];
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    classId: user.classId,
    className: found ? classDisplayName(found.grade, found.section) : null,
    mustChangePassword: user.mustChangePassword,
    consentAccepted: Boolean(user.consentAcceptedAt),
    school: await getSchool(user.schoolId),
  };
});
