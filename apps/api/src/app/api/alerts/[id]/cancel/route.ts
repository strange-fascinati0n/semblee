import { eq } from 'drizzle-orm';
import { toAlertView } from '@/features/alerts/queries';
import { requireTransition } from '@/features/alerts/transition';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alert } from '@/server/db/schema';
import { listUserIds } from '@/features/status/queries';
import { route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const actor = await requirePermission(request, 'alert.manage');
  await requireTransition(id, 'cancel', actor.schoolId);
  const [row] = await db
    .update(alert)
    .set({ state: 'cancelled', endedAt: new Date(), endedBy: actor.id })
    .where(eq(alert.id, id))
    .returning();
  await sendPush({
    kind: 'alert',
    refId: id,
    userIds: await listUserIds(actor.schoolId),
    channelId: 'general-v1',
    title: 'Alert cancelled',
    body: 'False alarm. No action needed.',
    data: { alertId: id, ended: 'true' },
  });
  await classChanged(actor.schoolId, null, 'alert');
  return { alert: await toAlertView(row!) };
});
