import {
  classDisplayName,
  decideDrillStart,
  DrillStartInput,
  type DrillHistoryItem,
} from '@semblee/shared';
import { and, desc, eq, inArray, isNull, ne, or } from 'drizzle-orm';
import { hasActiveAlert } from '@/features/alerts/active';
import { getActiveDrills, recipients, toDrillView } from '@/features/drills/queries';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { drill, drillArrival, drillRoom, schoolClass } from '@/server/db/schema';
import { conflict, HttpError, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const GET = route(async (request) => {
  const viewer = await requirePermission(request, 'drill.view');
  const running = await getActiveDrills(viewer.schoolId);
  const shown = running.filter(
    (row) => viewer.role === 'admin' || row.scope === 'school' || row.classId === viewer.classId,
  );
  const active = await Promise.all(shown.map((row) => toDrillView(row, viewer)));

  const past = await db
    .select({ row: drill, grade: schoolClass.grade, section: schoolClass.section })
    .from(drill)
    .leftJoin(schoolClass, eq(schoolClass.id, drill.classId))
    .where(
      and(
        ne(drill.state, 'active'),
        ne(drill.state, 'merged'),
        eq(drill.schoolId, viewer.schoolId),
        viewer.role === 'admin'
          ? undefined
          : or(isNull(drill.classId), eq(drill.classId, viewer.classId ?? drill.id)),
      ),
    )
    .orderBy(desc(drill.startedAt))
    .limit(50);
  const history: DrillHistoryItem[] = past.map(({ row, grade, section }) => ({
    id: row.id,
    scope: row.scope,
    className: grade === null || section === null ? null : classDisplayName(grade, section),
    state: row.state,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    expected: row.expectedCount,
    confirmed: row.confirmedCount,
  }));
  return { active, history };
});

export const POST = route(async (request) => {
  const input = await readBody(request, DrillStartInput);
  const classId = input.scope === 'class' ? (input.classId ?? null) : null;
  const viewer = await requirePermission(request, 'drill.view');
  const target = classId ?? (input.scope === 'class' ? viewer.classId : null);
  if (input.scope === 'class' && !target) {
    throw new HttpError(400, 'no_class', 'Choose a class first.');
  }
  const actor = await requirePermission(
    request,
    'drill.start',
    target ? { kind: 'class', classId: target } : { kind: 'all' },
  );

  const running = await getActiveDrills(actor.schoolId);
  const decision = decideDrillStart({
    alertActive: await hasActiveAlert(actor.schoolId),
    active: running.map((row) => ({ id: row.id, scope: row.scope, classId: row.classId })),
    scope: input.scope,
    classId: target,
  });
  if (!decision.ok) throw conflict(decision.message, decision.code);

  const [row] = await db
    .insert(drill)
    .values({ scope: input.scope, classId: target, startedBy: actor.id, schoolId: actor.schoolId })
    .returning()
    .catch(() => {
      throw conflict('A drill just started. Refresh and try again.', 'drill_running');
    });

  if (decision.mergeIds.length > 0) {
    const merged = decision.mergeIds;
    await db
      .update(drillArrival)
      .set({ drillId: row!.id })
      .where(inArray(drillArrival.drillId, merged));
    await db.update(drillRoom).set({ drillId: row!.id }).where(inArray(drillRoom.drillId, merged));
    await db
      .update(drill)
      .set({ state: 'merged', endedAt: new Date(), mergedInto: row!.id })
      .where(inArray(drill.id, merged));
  }

  await sendPush({
    kind: 'drill',
    refId: row!.id,
    userIds: await recipients(row!),
    channelId: 'drills-v1',
    title: 'DRILL · This is a drill',
    body: 'Go to the evacuation point. Tap Reached safe zone when you arrive.',
    data: { drillId: row!.id },
  });
  await classChanged(actor.schoolId, target, 'alert');
  return { drill: await toDrillView(row!, actor) };
});
