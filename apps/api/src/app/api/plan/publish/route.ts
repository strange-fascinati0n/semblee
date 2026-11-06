import { checkPublish, parseFloorPlan } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getOrCreateDraft, lockStatus } from '@/features/plan/queries';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { floorPlanVersion } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';
import { CHANNELS, publishChange } from '@/server/realtime';

export const POST = route(async (request) => {
  const admin = await requirePermission(request, 'plan.edit');
  if (!(await lockStatus(admin.id)).heldByMe) {
    throw conflict('Someone else is editing the plan.', 'plan_locked');
  }
  const { acceptWarnings } = await readBody(
    request,
    z.object({ acceptWarnings: z.boolean().default(false) }),
  );
  const draft = await getOrCreateDraft();
  const check = checkPublish(parseFloorPlan(draft.json));
  if (check.blocking.length > 0 || (check.warnings.length > 0 && !acceptWarnings)) {
    return { published: false, ...check };
  }

  await db
    .update(floorPlanVersion)
    .set({ status: 'archived' })
    .where(eq(floorPlanVersion.status, 'published'));
  await db
    .update(floorPlanVersion)
    .set({ status: 'published', publishedAt: new Date(), publishedBy: admin.id })
    .where(eq(floorPlanVersion.id, draft.id));
  await publishChange([CHANNELS.plan, CHANNELS.summary], 'plan');
  return { published: true, blocking: [], warnings: [], number: draft.number };
});
