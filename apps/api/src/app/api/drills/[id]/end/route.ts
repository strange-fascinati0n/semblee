import { canEndDrill } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { closeDrill, recipients } from '@/features/drills/queries';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { drill } from '@/server/db/schema';
import { conflict, forbidden, notFound, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const actor = await requirePermission(request, 'drill.view');
  const [row] = await db.select().from(drill).where(eq(drill.id, id));
  if (!row) throw notFound();
  if (!canEndDrill(actor, row)) throw forbidden();
  if (row.state !== 'active') throw conflict('This drill has already ended.', 'drill_ended');

  await closeDrill(row, 'ended', { endedBy: actor.id });
  await sendPush({
    kind: 'drill',
    refId: id,
    userIds: await recipients(row),
    channelId: 'general-v1',
    title: 'Drill ended',
    body: 'This was a drill. You may return.',
    data: { drillId: id },
  });
  await classChanged(row.classId, 'alert');
  return { ok: true };
});
