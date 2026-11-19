import {
  AlertInput,
  applyStagePrefix,
  alertTitle,
  canStartAlert,
  type AlertView,
} from '@semblee/shared';
import { desc, isNull } from 'drizzle-orm';
import { env } from '@/env';
import { hasActiveAlert } from '@/features/alerts/active';
import { toAlertView } from '@/features/alerts/queries';
import { interruptDrills } from '@/features/drills/queries';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alert, user } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const GET = route(async (request) => {
  await requirePermission(request, 'alert.manage');
  const rows = await db.select().from(alert).orderBy(desc(alert.startedAt)).limit(50);
  const alerts: AlertView[] = await Promise.all(rows.map(toAlertView));
  return { alerts };
});

export const POST = route(async (request) => {
  const actor = await requirePermission(request, 'alert.manage');
  const input = await readBody(request, AlertInput);
  if (!canStartAlert((await hasActiveAlert()) ? 1 : 0)) {
    throw conflict('An alert is already active.', 'alert_active');
  }

  const [row] = await db
    .insert(alert)
    .values({
      type: input.type,
      severity: input.severity,
      message: applyStagePrefix(input.message, env.APP_STAGE),
      targetBuildingId: input.targetBuildingId ?? null,
      startedBy: actor.id,
    })
    .returning()
    .catch(() => {
      throw conflict('An alert is already active.', 'alert_active');
    });

  const view = await toAlertView(row!);
  const everyone = await db.select({ id: user.id }).from(user).where(isNull(user.archivedAt));
  await sendPush({
    kind: 'alert',
    refId: row!.id,
    userIds: everyone.map((person) => person.id),
    channelId: 'alerts-v1',
    title: view.targetBuildingName
      ? `${alertTitle(view.type, view.severity)} · ${view.targetBuildingName}`
      : alertTitle(view.type, view.severity),
    body: view.message,
    data: { alertId: row!.id },
  });
  // Open apps hear about the alert first. Stopping drills (and freezing their reports) comes
  // after the push and is never allowed to fail the alert: a drill must not get in its way.
  await classChanged(null, 'alert');
  await interruptDrills(row!.id).catch(() => console.error('Stopping drills failed'));
  return { alert: view };
});
