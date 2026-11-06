import { AlertEndInput } from '@semblee/shared';
import { eq, isNull } from 'drizzle-orm';
import { toAlertView } from '@/features/alerts/queries';
import { requireTransition } from '@/features/alerts/transition';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alert, user } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const actor = await requirePermission(request, 'alert.manage');
  await requireTransition(id, 'end');
  const input = await readBody(request, AlertEndInput);
  const [row] = await db
    .update(alert)
    .set({
      state: 'ended',
      endedAt: new Date(),
      endedBy: actor.id,
      endNote: input.endNote || null,
    })
    .where(eq(alert.id, id))
    .returning();
  const everyone = await db.select({ id: user.id }).from(user).where(isNull(user.archivedAt));
  await sendPush({
    kind: 'alert',
    refId: id,
    userIds: everyone.map((person) => person.id),
    channelId: 'general-v1',
    title: 'ALL CLEAR',
    body: 'You may return.',
    data: { alertId: id, ended: 'true' },
  });
  await classChanged(null, 'alert');
  return { alert: await toAlertView(row!) };
});
