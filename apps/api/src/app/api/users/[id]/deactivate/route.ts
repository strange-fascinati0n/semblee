import { eq } from 'drizzle-orm';
import { requireManagedUser } from '@/features/accounts/target';
import { revokeSessions } from '@/server/accounts';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { device, schoolClass, user } from '@/server/db/schema';
import { route } from '@/server/http';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const { actor, target } = await requireManagedUser(request, id);
  await db.update(user).set({ archivedAt: new Date() }).where(eq(user.id, id));
  await db.delete(device).where(eq(device.userId, id));
  await revokeSessions(id);
  if (target.role === 'teacher') {
    await db.update(schoolClass).set({ adviserId: null }).where(eq(schoolClass.adviserId, id));
  }
  await classChanged(actor.schoolId, target.classId);
  return { ok: true };
});
