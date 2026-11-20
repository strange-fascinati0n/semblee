import { ALL_CLEAR_BANNER_MS, type AlertView } from '@semblee/shared';
import { and, desc, eq, gt, or } from 'drizzle-orm';
import { db } from '@/server/db';
import { alert, alertUpdate } from '@/server/db/schema';
import { getPublishedPlan } from '@/features/plan/queries';
import type { AlertRow } from '@/features/status/queries';

async function buildingName(row: AlertRow): Promise<string | null> {
  if (!row.targetBuildingId) return null;
  const plan = await getPublishedPlan(row.schoolId);
  return (
    plan?.json.buildings.find((building) => building.id === row.targetBuildingId)?.name ?? null
  );
}

/** An alert with its latest message and severity applied. */
export async function toAlertView(row: AlertRow): Promise<AlertView> {
  const [latest] = await db
    .select()
    .from(alertUpdate)
    .where(eq(alertUpdate.alertId, row.id))
    .orderBy(desc(alertUpdate.createdAt))
    .limit(1);
  return {
    id: row.id,
    type: row.type,
    severity: latest?.severity ?? row.severity,
    message: latest?.message ?? row.message,
    targetBuildingName: await buildingName(row),
    state: row.state,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    endNote: row.endNote,
    updatedAt: latest?.createdAt ?? null,
  };
}

/** The active alert, or one that ended recently enough to still show its closing banner. */
export async function getBannerAlert(schoolId: string): Promise<AlertRow | null> {
  const recent = new Date(Date.now() - ALL_CLEAR_BANNER_MS);
  const [row] = await db
    .select()
    .from(alert)
    .where(
      and(eq(alert.schoolId, schoolId), or(eq(alert.state, 'active'), gt(alert.endedAt, recent))),
    )
    .orderBy(desc(alert.startedAt))
    .limit(1);
  return row ?? null;
}
