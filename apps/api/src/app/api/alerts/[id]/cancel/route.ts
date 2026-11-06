import { eq, isNull } from 'drizzle-orm';
import { toAlertView } from '@/features/alerts/queries';
import { requireTransition } from '@/features/alerts/transition';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alert, user } from '@/server/db/schema';
import { route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const actor = await requirePermission(request, 'alert.manage');
  await requireTransition(id, 'cancel');
  const [row] = await db
    .update(alert)
    .set({ state: 'cancelled', endedAt: new Date(), endedBy: actor.id })
    .where(eq(alert.id, id))
    .returning();
  const everyone = await db.select({ id: user.id }).from(user).where(isNull(user.archivedAt));
  await sendPush({
    kind: 'alert',
    refId: id,
    userIds: everyone.map((person) => person.id),
    channelId: 'general-v1',
    title: 'Alert cancelled',
    body: 'False alarm. No action needed.',
    data: { alertId: id, ended: 'true' },
  });
  await classChanged(null, 'alert');
  return { alert: await toAlertView(row!) };
});
