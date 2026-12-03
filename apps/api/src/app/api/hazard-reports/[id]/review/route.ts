import {
  ALREADY_REVIEWED_TEXT,
  canTransition,
  HazardReviewInput,
  type HazardStatus,
} from '@semblee/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { getActiveAlert } from '@/features/alerts/active';
import { findReport, hazardsChanged, OPEN } from '@/features/hazards/queries';
import { requirePermission } from '@/server/authz';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { hazardReport } from '@/server/db/schema';
import { conflict, notFound, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

const NEXT: Record<'resolve' | 'close' | 'link', HazardStatus> = {
  resolve: 'resolved',
  close: 'closed',
  link: 'escalated',
};

/** Resolve, close or link to the active alert. Only one admin can win: the update is conditional. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'hazard.review');
  const input = await readBody(request, HazardReviewInput);
  const row = await findReport(id, admin.schoolId);
  if (!row) throw notFound();
  if (!canTransition(row.report.status, input.action)) {
    throw conflict(ALREADY_REVIEWED_TEXT, 'already_reviewed');
  }

  if (input.action === 'link') {
    const active = await getActiveAlert(admin.schoolId);
    if (!active || active.id !== input.alertId) {
      throw conflict('That alert is no longer active.', 'alert_not_active');
    }
  }

  const now = new Date();
  const updated = await db
    .update(hazardReport)
    .set({
      status: NEXT[input.action],
      closeReason: input.action === 'close' ? input.closeReason : null,
      reviewNote: input.action === 'link' ? null : input.reviewNote || null,
      alertId: input.action === 'link' ? input.alertId : null,
      reviewedAt: now,
      reviewedBy: admin.id,
      seenAt: sql`coalesce(${hazardReport.seenAt}, now())`,
      seenBy: sql`coalesce(${hazardReport.seenBy}, ${admin.id})`,
    })
    .where(
      and(
        eq(hazardReport.id, id),
        eq(hazardReport.schoolId, admin.schoolId),
        inArray(hazardReport.status, OPEN),
      ),
    )
    .returning({ id: hazardReport.id });
  if (updated.length === 0) throw conflict(ALREADY_REVIEWED_TEXT, 'already_reviewed');

  await audit(admin, 'hazard.review', id);
  if (input.action !== 'link') {
    await sendPush({
      kind: 'hazard',
      refId: id,
      userIds: [row.report.reporterId],
      channelId: 'general-v1',
      title: 'Hazard report update',
      body: 'The health office reviewed your report. Open SEMBLEE to see it.',
      data: { hazardReportId: id },
    }).catch(() => console.error('Hazard push failed'));
  }
  await hazardsChanged(admin.schoolId);
  return { ok: true };
});
