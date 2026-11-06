import {
  defaultPlan,
  isLockStale,
  parseFloorPlan,
  type FloorPlan,
} from '@semblee/shared';
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/server/db';
import { floorPlanVersion, planEditLock, pin, user } from '@/server/db/schema';
import { getDownloadUrl } from '@/server/storage';

export async function getPublishedPlan() {
  const [row] = await db
    .select()
    .from(floorPlanVersion)
    .where(eq(floorPlanVersion.status, 'published'));
  return row ?? null;
}

async function nextNumber(): Promise<number> {
  const [row] = await db
    .select({ next: sql<number>`coalesce(max(${floorPlanVersion.number}), 0) + 1` })
    .from(floorPlanVersion);
  return Number(row?.next ?? 1);
}

/** The single draft, created from the published plan or the default structure. */
export async function getOrCreateDraft() {
  const [draft] = await db
    .select()
    .from(floorPlanVersion)
    .where(eq(floorPlanVersion.status, 'draft'));
  if (draft) return draft;
  const published = await getPublishedPlan();
  const [created] = await db
    .insert(floorPlanVersion)
    .values({
      number: await nextNumber(),
      status: 'draft',
      json: published ? parseFloorPlan(published.json) : defaultPlan(),
    })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const [existing] = await db
    .select()
    .from(floorPlanVersion)
    .where(eq(floorPlanVersion.status, 'draft'));
  return existing!;
}

export async function saveDraft(json: FloorPlan) {
  const draft = await getOrCreateDraft();
  const [saved] = await db
    .update(floorPlanVersion)
    .set({ json, updatedAt: new Date() })
    .where(eq(floorPlanVersion.id, draft.id))
    .returning();
  return saved!;
}

export async function backgroundUrls(plan: FloorPlan | null): Promise<Record<string, string>> {
  const keys = (plan?.buildings ?? []).flatMap((building) =>
    building.levels.flatMap((level) => (level.background ? [level.background.key] : [])),
  );
  const entries = await Promise.all(
    keys.map(async (key) => [key, await getDownloadUrl(key)] as const),
  );
  return Object.fromEntries(entries);
}

export async function lockStatus(adminId: string) {
  const [row] = await db
    .select({ lock: planEditLock, name: user.displayName })
    .from(planEditLock)
    .innerJoin(user, eq(user.id, planEditLock.adminId))
    .where(eq(planEditLock.id, 1));
  if (!row) return { heldByMe: false, holderName: null, canTakeOver: false };
  const heldByMe = row.lock.adminId === adminId;
  return {
    heldByMe,
    holderName: heldByMe ? null : row.name,
    canTakeOver: !heldByMe && isLockStale(row.lock.heartbeatAt, new Date()),
  };
}

export async function requireLockHolder(adminId: string): Promise<boolean> {
  return (await lockStatus(adminId)).heldByMe;
}

/** Pins this viewer may see; meet-up pins are limited to the viewer's own class. */
export async function visiblePins(role: string, classId: string | null) {
  const rows = await db
    .select({
      id: pin.id,
      kind: pin.kind,
      label: pin.label,
      buildingId: pin.buildingId,
      levelId: pin.levelId,
      x: pin.x,
      y: pin.y,
      classId: pin.classId,
    })
    .from(pin)
    .where(
      and(
        isNull(pin.archivedAt),
        role === 'admin'
          ? undefined
          : or(
              inArray(pin.kind, ['hazard', 'safe_zone', 'exit', 'assembly']),
              classId ? eq(pin.classId, classId) : undefined,
            ),
      ),
    )
    .orderBy(desc(pin.createdAt));
  return rows;
}
