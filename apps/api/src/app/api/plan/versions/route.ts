import { desc, eq } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { floorPlanVersion, user } from '@/server/db/schema';
import { route } from '@/server/http';

export const GET = route(async (request) => {
  await requirePermission(request, 'plan.edit');
  const rows = await db
    .select({
      id: floorPlanVersion.id,
      number: floorPlanVersion.number,
      status: floorPlanVersion.status,
      publishedAt: floorPlanVersion.publishedAt,
      publishedByName: user.displayName,
    })
    .from(floorPlanVersion)
    .leftJoin(user, eq(user.id, floorPlanVersion.publishedBy))
    .orderBy(desc(floorPlanVersion.number));
  return { versions: rows };
});
