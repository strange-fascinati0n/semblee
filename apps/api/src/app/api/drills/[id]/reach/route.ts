import { arrivalTime, DrillReachInput, isLateSync } from '@semblee/shared';
import { eq, sql } from 'drizzle-orm';
import { finishIfComplete } from '@/features/drills/queries';
import { requirePermission, requireUser } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { drill, drillArrival } from '@/server/db/schema';
import { notFound, readBody, route } from '@/server/http';

/** A student's own "Reached safe zone". A queued tap may arrive after the drill has ended. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const viewer = await requireUser(request);
  const user = await requirePermission(request, 'drill.report', {
    kind: 'own',
    userId: viewer.id,
  });
  const input = await readBody(request, DrillReachInput);
  const [found] = await db.select().from(drill).where(eq(drill.id, id));
  if (!found) throw notFound();

  // A class drill that merged keeps collecting arrivals under the school drill.
  const [row] = found.mergedInto
    ? await db.select().from(drill).where(eq(drill.id, found.mergedInto))
    : [found];
  if (!row) throw notFound();
  const inScope = row.scope === 'school' || row.classId === user.classId;
  if (!inScope) throw notFound();

  const serverTime = new Date();
  const own = {
    reachedAt: arrivalTime(input.deviceTime, serverTime, row.startedAt),
    reportedBy: user.id,
    lateSync: isLateSync({ queued: input.queued, deviceTime: input.deviceTime, serverTime }),
  };
  // A first tap wins. An adviser's earlier check is replaced by the student's own tap,
  // keeping the confirmation, so the student's arrival time is the one recorded.
  await db
    .insert(drillArrival)
    .values({ drillId: row.id, studentId: user.id, ...own })
    .onConflictDoUpdate({
      target: [drillArrival.drillId, drillArrival.studentId],
      set: own,
      setWhere: sql`${drillArrival.reportedBy} <> ${drillArrival.studentId}`,
    });

  await finishIfComplete(row);
  await classChanged(user.classId, 'alert');
  return { ok: true };
});
