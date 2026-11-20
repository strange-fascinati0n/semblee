import { findRoomAt, LocationInput } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { getActiveAlert } from '@/features/alerts/active';
import { getPublishedPlan } from '@/features/plan/queries';
import { requirePermission, requireUser } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { studentLocation } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const POST = route(async (request) => {
  const viewer = await requireUser(request);
  const user = await requirePermission(request, 'location.share', {
    kind: 'own',
    userId: viewer.id,
  });
  const input = await readBody(request, LocationInput);
  const [alert, plan] = await Promise.all([
    getActiveAlert(user.schoolId),
    getPublishedPlan(user.schoolId),
  ]);
  const alertId = alert?.id ?? null;

  const level = plan?.json.buildings
    .find((building) => building.id === input.buildingId)
    ?.levels.find((item) => item.id === input.levelId);
  const room = level ? findRoomAt(level.rooms, input) : null;

  const values = {
    buildingId: input.buildingId,
    levelId: input.levelId,
    x: input.x,
    y: input.y,
    roomId: room?.id ?? null,
    sharedAt: new Date(),
  };
  const [existing] = await db
    .select({ id: studentLocation.id })
    .from(studentLocation)
    .where(
      and(
        eq(studentLocation.userId, user.id),
        alertId ? eq(studentLocation.alertId, alertId) : isNull(studentLocation.alertId),
      ),
    );
  if (existing) {
    await db.update(studentLocation).set(values).where(eq(studentLocation.id, existing.id));
  } else {
    await db.insert(studentLocation).values({ ...values, userId: user.id, alertId });
  }
  await classChanged(user.schoolId, user.classId);
  return { roomName: room?.name ?? null };
});
