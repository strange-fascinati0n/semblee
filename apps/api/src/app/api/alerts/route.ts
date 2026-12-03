import {
  AlertInput,
  applyStagePrefix,
  alertTitle,
  canStartAlert,
  type AlertView,
} from '@semblee/shared';
import { desc, eq } from 'drizzle-orm';
import { env } from '@/env';
import { hasActiveAlert } from '@/features/alerts/active';
import { toAlertView } from '@/features/alerts/queries';
import { interruptDrills } from '@/features/drills/queries';
import { escalateReport, hazardsChanged } from '@/features/hazards/queries';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alert } from '@/server/db/schema';
import { listUserIds } from '@/features/status/queries';
import { conflict, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const GET = route(async (request) => {
  const admin = await requirePermission(request, 'alert.manage');
  const rows = await db
    .select()
    .from(alert)
    .where(eq(alert.schoolId, admin.schoolId))
    .orderBy(desc(alert.startedAt))
    .limit(50);
  const alerts: AlertView[] = await Promise.all(rows.map(toAlertView));
  return { alerts };
});

export const POST = route(async (request) => {
  const actor = await requirePermission(request, 'alert.manage');
  const input = await readBody(request, AlertInput);
  if (!canStartAlert((await hasActiveAlert(actor.schoolId)) ? 1 : 0)) {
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
      schoolId: actor.schoolId,
    })
    .returning()
    .catch(() => {
      throw conflict('An alert is already active.', 'alert_active');
    });

  const view = await toAlertView(row!);
  await sendPush({
    kind: 'alert',
    refId: row!.id,
    userIds: await listUserIds(actor.schoolId),
    channelId: 'alerts-v1',
    title: view.targetBuildingName
      ? `${alertTitle(view.type, view.severity)} · ${view.targetBuildingName}`
      : alertTitle(view.type, view.severity),
    body: view.message,
    data: { alertId: row!.id },
  });
  // Open apps hear about the alert first. Stopping drills (and freezing their reports) comes
  // after the push and is never allowed to fail the alert: a drill must not get in its way.
  await classChanged(actor.schoolId, null, 'alert');
  await interruptDrills(row!.id, actor.schoolId).catch(() =>
    console.error('Stopping drills failed'),
  );
  if (!input.hazardReportId) return { alert: view };

  // The alert is out. Linking its hazard report comes last and never fails the alert.
  const hazardLinked = await escalateReport(input.hazardReportId, row!.id, actor).catch(() => {
    console.error('Linking the hazard report failed');
    return false;
  });
  if (hazardLinked) await hazardsChanged(actor.schoolId);
  return { alert: view, hazardLinked };
});
