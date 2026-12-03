import { arrivalState, classDisplayName, type LiveState } from '@semblee/shared';
import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import { getBannerAlert, toAlertView } from '@/features/alerts/queries';
import { drillForClass, getActiveDrills } from '@/features/drills/queries';
import { getPublishedPlan } from '@/features/plan/queries';
import { attendanceToday, getCheckinInterval, loadStatuses } from '@/features/status/queries';
import { unreadTotal } from '@/features/chat/queries';
import { pendingHazardCount } from '@/features/hazards/queries';
import { requireUser } from '@/server/authz';
import { db } from '@/server/db';
import {
  announcement,
  drillArrival,
  meetupRequest,
  pin,
  ringCommand,
  schoolClass,
  statusReport,
} from '@/server/db/schema';
import { route } from '@/server/http';
import { checkPushReceipts } from '@/server/push';

/** Everything a polling app needs in one small response. */
export const GET = route(async (request): Promise<LiveState> => {
  const user = await requireUser(request);
  const [alertRow, intervalMinutes, published, drills] = await Promise.all([
    getBannerAlert(user.schoolId),
    getCheckinInterval(user.schoolId),
    getPublishedPlan(user.schoolId),
    // Polling carries real alerts too, so a drill problem must not break it.
    getActiveDrills(user.schoolId).catch(() => []),
  ]);
  if (Math.random() < 0.05) await checkPushReceipts().catch(() => undefined);

  let my: LiveState['my'] = null;
  if (alertRow?.state === 'active') {
    const attendance = user.role === 'student' ? await attendanceToday([user.id]) : new Map();
    const statuses = await loadStatuses(alertRow, [user.id], attendance);
    const [last] = await db
      .select({ createdAt: statusReport.createdAt })
      .from(statusReport)
      .where(and(eq(statusReport.alertId, alertRow.id), eq(statusReport.userId, user.id)))
      .orderBy(desc(statusReport.createdAt))
      .limit(1);
    const since = last?.createdAt ?? alertRow.startedAt;
    my = {
      status: statuses.get(user.id)!.status,
      lastReportAt: last?.createdAt ?? null,
      nextCheckinAt: new Date(since.getTime() + intervalMinutes * 60_000),
    };
  }

  const [ring] =
    user.role === 'student'
      ? await db
          .select({
            id: ringCommand.id,
            sentAt: ringCommand.sentAt,
            expiresAt: ringCommand.expiresAt,
            dismissedAt: ringCommand.dismissedAt,
          })
          .from(ringCommand)
          .where(
            and(
              eq(ringCommand.studentId, user.id),
              isNull(ringCommand.dismissedAt),
              gt(ringCommand.expiresAt, new Date()),
            ),
          )
          .orderBy(desc(ringCommand.sentAt))
          .limit(1)
      : [];

  const [meetup] = user.classId
    ? await db
        .select({ label: pin.label })
        .from(pin)
        .where(and(eq(pin.classId, user.classId), eq(pin.kind, 'meetup'), isNull(pin.archivedAt)))
    : [];

  const [latest] = await db
    .select({ id: announcement.id })
    .from(announcement)
    .where(
      and(
        eq(announcement.schoolId, user.schoolId),
        user.role === 'admin' ? undefined : eq(announcement.classId, user.classId ?? ''),
      ),
    )
    .orderBy(desc(announcement.createdAt))
    .limit(1)
    .catch(() => []);

  const [pending] =
    user.role === 'admin'
      ? await db
          .select({ total: count() })
          .from(meetupRequest)
          .where(
            and(eq(meetupRequest.status, 'pending'), eq(meetupRequest.schoolId, user.schoolId)),
          )
      : [];

  let liveDrill: LiveState['drill'] = null;
  if (drills.length > 0) {
    const running =
      user.role === 'admin'
        ? (drills.find((item) => item.scope === 'school') ?? drills[0]!)
        : drillForClass(drills, user.classId);
    if (running) {
      const [arrival] =
        user.role === 'student'
          ? await db
              .select({
                confirmedAt: drillArrival.confirmedAt,
                studentId: drillArrival.studentId,
                reportedBy: drillArrival.reportedBy,
              })
              .from(drillArrival)
              .where(and(eq(drillArrival.drillId, running.id), eq(drillArrival.studentId, user.id)))
          : [];
      const [item] = running.classId
        ? await db.select().from(schoolClass).where(eq(schoolClass.id, running.classId))
        : [];
      liveDrill = {
        id: running.id,
        scope: running.scope,
        className: item ? classDisplayName(item.grade, item.section) : null,
        startedAt: running.startedAt,
        myState: user.role === 'student' ? arrivalState(arrival) : null,
      };
    }
  }

  const unreadMessages = await unreadTotal({
    id: user.id,
    role: user.role,
    classId: user.classId,
    schoolId: user.schoolId,
    displayName: user.displayName,
    // A chat problem must never break the poll that carries real alerts.
  }).catch(() => 0);

  // Like chat, a hazard count problem must never break the poll that carries real alerts.
  const pendingHazards =
    user.role === 'admin' ? await pendingHazardCount(user.schoolId).catch(() => 0) : 0;

  return {
    serverTime: Date.now(),
    unreadMessages,
    alert: alertRow ? await toAlertView(alertRow) : null,
    drill: liveDrill,
    my,
    checkinIntervalMinutes: intervalMinutes,
    planVersion: published?.number ?? null,
    ring: ring ?? null,
    meetup: meetup ?? null,
    latestAnnouncementId: latest?.id ?? null,
    pendingRequests: pending?.total ?? 0,
    pendingHazards,
  };
});
