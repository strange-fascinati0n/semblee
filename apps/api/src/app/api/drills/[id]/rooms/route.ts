import { DrillRoomInput } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { findDrill } from '@/features/drills/queries';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { drillRoom } from '@/server/db/schema';
import { conflict, notFound, readBody, route } from '@/server/http';

/** Marks a room as checked and empty, or takes the mark back. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const actor = await requirePermission(request, 'drill.confirm');
  const input = await readBody(request, DrillRoomInput);
  const row = await findDrill(id, actor.schoolId);
  if (!row) throw notFound();
  if (row.state !== 'active') throw conflict('This drill has ended.', 'drill_ended');

  if (input.cleared) {
    await db
      .insert(drillRoom)
      .values({ drillId: id, levelId: input.levelId, roomId: input.roomId, clearedBy: actor.id })
      .onConflictDoUpdate({
        target: [drillRoom.drillId, drillRoom.levelId, drillRoom.roomId],
        set: { clearedBy: actor.id, clearedAt: new Date(), archivedAt: null },
      });
  } else {
    await db
      .update(drillRoom)
      .set({ archivedAt: new Date() })
      .where(
        and(
          eq(drillRoom.drillId, id),
          eq(drillRoom.levelId, input.levelId),
          eq(drillRoom.roomId, input.roomId),
        ),
      );
  }
  await classChanged(row.schoolId, row.classId, 'alert');
  return { ok: true };
});
