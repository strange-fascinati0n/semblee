import { AlertUpdateInput, alertTitle, applyStagePrefix } from '@semblee/shared';
import { isNull } from 'drizzle-orm';
import { env } from '@/env';
import { toAlertView } from '@/features/alerts/queries';
import { requireTransition } from '@/features/alerts/transition';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alertUpdate, user } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route<{ id: string }>(async (request, { id }) => {
  await requirePermission(request, 'alert.manage');
  const row = await requireTransition(id, 'update');
  const input = await readBody(request, AlertUpdateInput);
  const message = applyStagePrefix(input.message, env.APP_STAGE);
  await db.insert(alertUpdate).values({ alertId: id, message, severity: input.severity });

  const everyone = await db.select({ id: user.id }).from(user).where(isNull(user.archivedAt));
  await sendPush({
    kind: 'alert',
    refId: id,
    userIds: everyone.map((person) => person.id),
    channelId: 'alerts-v1',
    title: `UPDATE · ${alertTitle(row.type, input.severity)}`,
    body: message,
    data: { alertId: id },
  });
  await classChanged(null, 'alert');
  return { alert: await toAlertView(row) };
});
