import { and, eq } from 'drizzle-orm';
import { requirePermission, requireUser } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { ringCommand } from '@/server/db/schema';
import { route } from '@/server/http';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const viewer = await requireUser(request);
  const user = await requirePermission(request, 'ring.dismiss', { kind: 'own', userId: viewer.id });
  await db
    .update(ringCommand)
    .set({ dismissedAt: new Date() })
    .where(and(eq(ringCommand.id, id), eq(ringCommand.studentId, user.id)));
  await classChanged(user.schoolId, user.classId);
  return { ok: true };
});
