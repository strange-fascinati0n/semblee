import {
  classDisplayName,
  publishChannels,
  type HazardDetail,
  type HazardReportItem,
  type HazardStatus,
} from '@semblee/shared';
import { and, asc, count, desc, eq, gt, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { CurrentUser } from '@/server/authz';
import { db } from '@/server/db';
import { hazardReport, schoolClass, studentProfile, user } from '@/server/db/schema';
import { publishChange } from '@/server/realtime';

const reporter = alias(user, 'reporter');
const seenUser = alias(user, 'seen_user');
const reviewUser = alias(user, 'review_user');

export const OPEN: HazardStatus[] = ['new', 'seen'];

const columns = {
  report: hazardReport,
  reporterName: reporter.displayName,
  reporterRole: reporter.role,
  firstName: studentProfile.firstName,
  lastName: studentProfile.lastName,
  grade: schoolClass.grade,
  section: schoolClass.section,
  seenByName: seenUser.displayName,
  reviewedByName: reviewUser.displayName,
};

function select() {
  return db
    .select(columns)
    .from(hazardReport)
    .innerJoin(reporter, eq(reporter.id, hazardReport.reporterId))
    .leftJoin(studentProfile, eq(studentProfile.userId, hazardReport.reporterId))
    .leftJoin(schoolClass, eq(schoolClass.id, hazardReport.classId))
    .leftJoin(seenUser, eq(seenUser.id, hazardReport.seenBy))
    .leftJoin(reviewUser, eq(reviewUser.id, hazardReport.reviewedBy));
}

type Row = Awaited<ReturnType<ReturnType<typeof select>['where']>>[number];

const isStaff = (viewer: CurrentUser) => viewer.role !== 'student';

/** What this viewer may read of a row: reporters never see staff fields or a close reason. */
export function toItem(row: Row, viewer: CurrentUser): HazardReportItem {
  const r = row.report;
  const staff = isStaff(viewer);
  return {
    id: r.id,
    type: r.type,
    where: r.where,
    note: r.note,
    buildingId: r.buildingId,
    levelId: r.levelId,
    status: r.status,
    closeReason: staff ? (r.closeReason ?? null) : null,
    reviewNote: r.reviewNote,
    alertId: r.alertId,
    createdAt: r.createdAt,
    seenAt: r.seenAt,
    reviewedAt: r.reviewedAt,
    mine: r.reporterId === viewer.id,
    reporterName: staff ? row.reporterName : null,
    className:
      staff && row.grade !== null && row.section !== null
        ? classDisplayName(row.grade, row.section)
        : null,
  };
}

export function toDetail(row: Row, viewer: CurrentUser): HazardDetail {
  const staff = isStaff(viewer);
  const admin = viewer.role === 'admin';
  return {
    ...toItem(row, viewer),
    reporterId: admin ? row.report.reporterId : null,
    reporterFirstName: admin ? (row.firstName ?? row.reporterName) : null,
    seenByName: staff ? row.seenByName : null,
    reviewedByName: staff ? row.reviewedByName : null,
  };
}

/** Whether this viewer may open the report: an admin of its school, its reporter, or the adviser of a student reporter's class. */
export function canSee(row: Row, viewer: CurrentUser): boolean {
  if (row.report.schoolId !== viewer.schoolId) return false;
  if (viewer.role === 'admin') return true;
  if (row.report.reporterId === viewer.id) return true;
  return (
    viewer.role === 'teacher' &&
    Boolean(viewer.classId) &&
    row.report.classId === viewer.classId &&
    row.reporterRole === 'student'
  );
}

export async function findReport(id: string, schoolId: string): Promise<Row | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await select().where(
    and(eq(hazardReport.id, id), eq(hazardReport.schoolId, schoolId)),
  );
  return row ?? null;
}

export async function listReports(
  viewer: CurrentUser,
  options: { status: 'open' | 'all'; scope: 'mine' | 'class'; alertId?: string },
): Promise<Row[]> {
  const filters: (SQL | undefined)[] = [eq(hazardReport.schoolId, viewer.schoolId)];
  if (options.status === 'open') filters.push(inArray(hazardReport.status, OPEN));
  if (options.alertId) filters.push(eq(hazardReport.alertId, options.alertId));
  if (viewer.role === 'student') {
    filters.push(eq(hazardReport.reporterId, viewer.id));
  } else if (viewer.role === 'teacher') {
    if (options.scope === 'class') {
      if (!viewer.classId) return [];
      filters.push(eq(hazardReport.classId, viewer.classId), eq(reporter.role, 'student'));
    } else {
      filters.push(eq(hazardReport.reporterId, viewer.id));
    }
  }
  // An admin's open queue is oldest first, so nothing sits; everything else is newest first.
  const oldestFirst = viewer.role === 'admin' && options.status === 'open';
  return select()
    .where(and(...filters))
    .orderBy(oldestFirst ? asc(hazardReport.createdAt) : desc(hazardReport.createdAt))
    .limit(100);
}

/** The reporter's open reports and the ones filed in the last rolling hour. */
export async function reporterCounts(reporterId: string) {
  const since = new Date(Date.now() - 60 * 60_000);
  const [row] = await db
    .select({
      openCount: sql<number>`count(*) filter (where ${inArray(hazardReport.status, OPEN)})`.mapWith(
        Number,
      ),
      lastHourCount:
        sql<number>`count(*) filter (where ${gt(hazardReport.createdAt, since)})`.mapWith(Number),
    })
    .from(hazardReport)
    .where(eq(hazardReport.reporterId, reporterId));
  return { openCount: row?.openCount ?? 0, lastHourCount: row?.lastHourCount ?? 0 };
}

export async function pendingHazardCount(schoolId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(hazardReport)
    .where(and(eq(hazardReport.schoolId, schoolId), inArray(hazardReport.status, OPEN)));
  return row?.total ?? 0;
}

export async function adminIds(schoolId: string): Promise<string[]> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.schoolId, schoolId), eq(user.role, 'admin'), isNull(user.archivedAt)));
  return rows.map((row) => row.id);
}

/** Escalating from Trigger alert: only a report still new or seen is linked. */
export async function escalateReport(
  reportId: string,
  alertId: string,
  admin: { id: string; schoolId: string },
): Promise<boolean> {
  const now = new Date();
  const updated = await db
    .update(hazardReport)
    .set({
      status: 'escalated',
      alertId,
      reviewedAt: now,
      reviewedBy: admin.id,
      seenAt: sql`coalesce(${hazardReport.seenAt}, now())`,
      seenBy: sql`coalesce(${hazardReport.seenBy}, ${admin.id})`,
    })
    .where(
      and(
        eq(hazardReport.id, reportId),
        eq(hazardReport.schoolId, admin.schoolId),
        inArray(hazardReport.status, OPEN),
      ),
    )
    .returning({ id: hazardReport.id });
  return updated.length > 0;
}

/** Tells open admin apps to refetch; carries no report content. */
export const hazardsChanged = (schoolId: string) =>
  publishChange(publishChannels(schoolId, ['admin']), 'hazards');
