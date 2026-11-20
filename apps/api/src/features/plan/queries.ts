import {
  defaultPlan,
  isLockStale,
  keyBelongsToSchool,
  parseFloorPlan,
  type FloorPlan,
} from '@semblee/shared';
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/server/db';
import { floorPlanVersion, planEditLock, pin, user } from '@/server/db/schema';
import { getDownloadUrl } from '@/server/storage';

export async function getPublishedPlan(schoolId: string) {
  const [row] = await db
    .select()
    .from(floorPlanVersion)
    .where(and(eq(floorPlanVersion.status, 'published'), eq(floorPlanVersion.schoolId, schoolId)));
  return row ?? null;
}

async function nextNumber(schoolId: string): Promise<number> {
  const [row] = await db
    .select({ next: sql<number>`coalesce(max(${floorPlanVersion.number}), 0) + 1` })
    .from(floorPlanVersion)
    .where(eq(floorPlanVersion.schoolId, schoolId));
  return Number(row?.next ?? 1);
}

async function findDraft(schoolId: string) {
  const [draft] = await db
    .select()
    .from(floorPlanVersion)
    .where(and(eq(floorPlanVersion.status, 'draft'), eq(floorPlanVersion.schoolId, schoolId)));
  return draft ?? null;
}

/** The school's single draft, created from its published plan or the default structure. */
export async function getOrCreateDraft(schoolId: string) {
  const draft = await findDraft(schoolId);
  if (draft) return draft;
  const published = await getPublishedPlan(schoolId);
  const [created] = await db
    .insert(floorPlanVersion)
    .values({
      number: await nextNumber(schoolId),
      status: 'draft',
      json: published ? parseFloorPlan(published.json) : defaultPlan(),
      schoolId,
    })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  return (await findDraft(schoolId))!;
}

export async function saveDraft(schoolId: string, json: FloorPlan) {
  const draft = await getOrCreateDraft(schoolId);
  const [saved] = await db
    .update(floorPlanVersion)
    .set({ json, updatedAt: new Date() })
    .where(eq(floorPlanVersion.id, draft.id))
    .returning();
  return saved!;
}

/** Read links only for this school's own images; any other key is left out. */
export async function backgroundUrls(
  plan: FloorPlan | null,
  schoolId: string,
): Promise<Record<string, string>> {
  const keys = (plan?.buildings ?? []).flatMap((building) =>
    building.levels.flatMap((level) => (level.background ? [level.background.key] : [])),
  );
  const entries = await Promise.all(
    keys
      .filter((key) => keyBelongsToSchool(key, schoolId))
      .map(async (key) => [key, await getDownloadUrl(key)] as const),
  );
  return Object.fromEntries(entries);
}

export async function lockStatus(adminId: string, schoolId: string) {
  const [row] = await db
    .select({ lock: planEditLock, name: user.displayName })
    .from(planEditLock)
    .innerJoin(user, eq(user.id, planEditLock.adminId))
    .where(eq(planEditLock.schoolId, schoolId));
  if (!row) return { heldByMe: false, holderName: null, canTakeOver: false };
  const heldByMe = row.lock.adminId === adminId;
  return {
    heldByMe,
    holderName: heldByMe ? null : row.name,
    canTakeOver: !heldByMe && isLockStale(row.lock.heartbeatAt, new Date()),
  };
}

export async function requireLockHolder(adminId: string, schoolId: string): Promise<boolean> {
  return (await lockStatus(adminId, schoolId)).heldByMe;
}

/** Pins this viewer may see; meet-up pins are limited to the viewer's own class. */
export async function visiblePins(schoolId: string, role: string, classId: string | null) {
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
        eq(pin.schoolId, schoolId),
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
