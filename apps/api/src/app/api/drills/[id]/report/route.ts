import { buildDrillReport, canViewDrillReport, summarizePush } from '@semblee/shared';
import { findDrill } from '@/features/drills/queries';
import { getSnapshot, startPushRows } from '@/features/drills/report';
import { requireClassAccess, requirePermission } from '@/server/authz';
import { conflict, notFound, route } from '@/server/http';
import { checkPushReceipts } from '@/server/push';

/** A finished drill's report. Names are narrowed to what this viewer may see. */
export const GET = route<{ id: string }>(async (request, { id }) => {
  const viewer = await requirePermission(request, 'drill.review');
  const row = await findDrill(id, viewer.schoolId);
  if (!row || row.state === 'merged') throw notFound();
  if (row.classId) await requireClassAccess(request, 'drill.review', row.classId);
  if (!canViewDrillReport(viewer, row)) throw notFound();
  if (row.state === 'active') {
    throw conflict(
      'This drill is still running. Its report is ready when it ends.',
      'drill_running',
    );
  }

  const snapshot = await getSnapshot(row);
  if (!snapshot) throw notFound();
  await checkPushReceipts().catch(() => undefined);
  const notifications = summarizePush(await startPushRows(row));
  return { report: buildDrillReport(row.id, snapshot, viewer, notifications) };
});
