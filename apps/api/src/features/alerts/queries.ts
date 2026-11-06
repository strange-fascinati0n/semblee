import { ALL_CLEAR_BANNER_MS, type AlertView } from '@semblee/shared';
import { desc, eq, gt, or } from 'drizzle-orm';
import { db } from '@/server/db';
import { alert, alertUpdate, floorPlanVersion } from '@/server/db/schema';
import type { AlertRow } from '@/features/status/queries';

async function buildingName(id: string | null): Promise<string | null> {
  if (!id) return null;
  const [row] = await db
    .select({ json: floorPlanVersion.json })
    .from(floorPlanVersion)
    .where(eq(floorPlanVersion.status, 'published'));
  return row?.json.buildings.find((building) => building.id === id)?.name ?? null;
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
    targetBuildingName: await buildingName(row.targetBuildingId),
    state: row.state,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    endNote: row.endNote,
    updatedAt: latest?.createdAt ?? null,
  };
}

/** The active alert, or one that ended recently enough to still show its closing banner. */
export async function getBannerAlert(): Promise<AlertRow | null> {
  const recent = new Date(Date.now() - ALL_CLEAR_BANNER_MS);
  const [row] = await db
    .select()
    .from(alert)
    .where(or(eq(alert.state, 'active'), gt(alert.endedAt, recent)))
    .orderBy(desc(alert.startedAt))
    .limit(1);
  return row ?? null;
}
