import { and, eq } from 'drizzle-orm';
import { canSee, findReport, hazardsChanged, toDetail } from '@/features/hazards/queries';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { hazardReport } from '@/server/db/schema';
import { notFound, route } from '@/server/http';

/**
 * One report. Another school's report, or one outside the viewer's scope, answers as not found.
 * The first time an admin opens a new report it becomes seen; the reporter gets no push for it.
 */
export const GET = route<{ id: string }>(async (request, { id }) => {
  const viewer = await requirePermission(request, 'hazard.view');
  let row = await findReport(id, viewer.schoolId);
  if (!row || !canSee(row, viewer)) throw notFound();

  if (viewer.role === 'admin' && row.report.status === 'new') {
    const updated = await db
      .update(hazardReport)
      .set({ status: 'seen', seenAt: new Date(), seenBy: viewer.id })
      .where(and(eq(hazardReport.id, id), eq(hazardReport.status, 'new')))
      .returning({ id: hazardReport.id });
    if (updated.length > 0) await hazardsChanged(viewer.schoolId);
    row = (await findReport(id, viewer.schoolId)) ?? row;
  }
  return { report: toDetail(row, viewer) };
});
