import { acquiresLock } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { lockStatus } from '@/features/plan/queries';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { planEditLock } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

/** Takes the lock or renews it as a heartbeat. */
export const POST = route(async (request) => {
  const admin = await requirePermission(request, 'plan.edit');
  const { takeOver } = await readBody(request, z.object({ takeOver: z.boolean().default(false) }));
  const [lock] = await db
    .select()
    .from(planEditLock)
    .where(eq(planEditLock.schoolId, admin.schoolId));
  const now = new Date();
  const acquired = acquiresLock({
    holderId: lock?.adminId ?? null,
    heartbeatAt: lock?.heartbeatAt ?? null,
    adminId: admin.id,
    now,
    takeOver,
  });
  if (acquired) {
    await db
      .insert(planEditLock)
      .values({ adminId: admin.id, heartbeatAt: now, schoolId: admin.schoolId })
      .onConflictDoUpdate({
        target: planEditLock.schoolId,
        set: { adminId: admin.id, heartbeatAt: now },
      });
  }
  return lockStatus(admin.id, admin.schoolId);
});

export const DELETE = route(async (request) => {
  const admin = await requirePermission(request, 'plan.edit');
  await db.delete(planEditLock).where(eq(planEditLock.adminId, admin.id));
  return { ok: true };
});
