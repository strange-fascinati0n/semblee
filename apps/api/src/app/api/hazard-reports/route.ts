import {
  canFileReport,
  HAZARD_TYPE_LABELS,
  HazardListQuery,
  HazardReportInput,
  RATE_LIMITED_TEXT,
  shortDisplayName,
  shortName,
  TOO_MANY_OPEN_TEXT,
} from '@semblee/shared';
import { getPublishedPlan } from '@/features/plan/queries';
import {
  adminIds,
  findReport,
  hazardsChanged,
  listReports,
  reporterCounts,
  toItem,
} from '@/features/hazards/queries';
import { requireClassAccess, requirePermission, requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { hazardReport } from '@/server/db/schema';
import { forbidden, HttpError, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

/** Reports this viewer may see: own; an adviser's class; an admin's whole school. */
export const GET = route(async (request) => {
  const viewer = await requirePermission(request, 'hazard.view');
  const query = HazardListQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
  if (query.alertId && viewer.role !== 'admin') throw forbidden();
  if (viewer.role === 'teacher' && query.scope === 'class' && viewer.classId) {
    await requireClassAccess(request, 'hazard.view', viewer.classId);
  }
  const rows = await listReports(viewer, query);
  return { reports: rows.map((row) => toItem(row, viewer)) };
});

/** Files a report. Admins get a push and a realtime signal; neither carries what was reported. */
export const POST = route(async (request) => {
  const viewer = await requireUser(request);
  await requirePermission(request, 'hazard.report', { kind: 'own', userId: viewer.id });
  const input = await readBody(request, HazardReportInput);

  if (input.buildingId) {
    const published = await getPublishedPlan(viewer.schoolId);
    const building = published?.json.buildings.find((item) => item.id === input.buildingId);
    if (!building?.levels.some((level) => level.id === input.levelId)) {
      throw new HttpError(400, 'invalid_input', 'Please check what you entered.');
    }
  }

  const check = canFileReport(await reporterCounts(viewer.id));
  if (!check.ok) {
    throw new HttpError(
      429,
      check.code,
      check.code === 'too_many_open' ? TOO_MANY_OPEN_TEXT : RATE_LIMITED_TEXT,
    );
  }

  const [created] = await db
    .insert(hazardReport)
    .values({
      reporterId: viewer.id,
      classId: viewer.classId,
      type: input.type,
      where: input.where,
      note: input.note || null,
      buildingId: input.buildingId ?? null,
      levelId: input.levelId ?? null,
      schoolId: viewer.schoolId,
    })
    .returning({ id: hazardReport.id });
  const row = (await findReport(created!.id, viewer.schoolId))!;

  const name =
    row.firstName && row.lastName
      ? shortName(row.firstName, row.lastName)
      : shortDisplayName(viewer.displayName);
  // The report is saved: a push or realtime problem must not turn it into an error.
  await sendPush({
    kind: 'hazard',
    refId: created!.id,
    userIds: await adminIds(viewer.schoolId),
    channelId: 'hazards-v1',
    title: `Hazard report: ${HAZARD_TYPE_LABELS[input.type]}`,
    body: `${name} reported a hazard. Open SEMBLEE to review.`,
    data: { hazardReportId: created!.id },
  }).catch(() => console.error('Hazard push failed'));
  await hazardsChanged(viewer.schoolId);
  return { report: toItem(row, viewer) };
});
