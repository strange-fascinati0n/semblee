import { AlertUpdateInput, alertTitle, applyStagePrefix } from '@semblee/shared';
import { env } from '@/env';
import { toAlertView } from '@/features/alerts/queries';
import { requireTransition } from '@/features/alerts/transition';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alertUpdate } from '@/server/db/schema';
import { listUserIds } from '@/features/status/queries';
import { readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'alert.manage');
  const row = await requireTransition(id, 'update', admin.schoolId);
  const input = await readBody(request, AlertUpdateInput);
  const message = applyStagePrefix(input.message, env.APP_STAGE);
  await db.insert(alertUpdate).values({ alertId: id, message, severity: input.severity });

  await sendPush({
    kind: 'alert',
    refId: id,
    userIds: await listUserIds(admin.schoolId),
    channelId: 'alerts-v1',
    title: `UPDATE · ${alertTitle(row.type, input.severity)}`,
    body: message,
    data: { alertId: id },
  });
  await classChanged(admin.schoolId, null, 'alert');
  return { alert: await toAlertView(row) };
});
