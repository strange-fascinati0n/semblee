import { parseFloorPlan } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { lockStatus, saveDraft } from '@/features/plan/queries';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { floorPlanVersion } from '@/server/db/schema';
import { conflict, notFound, route } from '@/server/http';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'plan.edit');
  if (!(await lockStatus(admin.id, admin.schoolId)).heldByMe) {
    throw conflict('Someone else is editing the plan.', 'plan_locked');
  }
  const [row] = await db
    .select()
    .from(floorPlanVersion)
    .where(and(eq(floorPlanVersion.id, id), eq(floorPlanVersion.schoolId, admin.schoolId)));
  if (!row) throw notFound();
  await saveDraft(admin.schoolId, parseFloorPlan(row.json));
  return { ok: true };
});
