import { isLateSync, StatusReportInput } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { classAdviserId, listAdminIds } from '@/features/status/queries';
import { requirePermission, requireUser } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { alert, missingFlag, statusReport } from '@/server/db/schema';
import { notFound, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route(async (request) => {
  const viewer = await requireUser(request);
  const user = await requirePermission(request, 'status.report', {
    kind: 'own',
    userId: viewer.id,
  });
  const input = await readBody(request, StatusReportInput);
  const [row] = await db
    .select()
    .from(alert)
    .where(and(eq(alert.id, input.alertId), eq(alert.schoolId, user.schoolId)));
  if (!row) throw notFound();

  const serverTime = new Date();
  await db.insert(statusReport).values({
    alertId: input.alertId,
    userId: user.id,
    status: input.status,
    source: 'self',
    note: input.note || null,
    deviceTime: input.deviceTime,
    lateSync: isLateSync({ queued: input.queued, deviceTime: input.deviceTime, serverTime }),
  });

  const adviser = user.classId ? await classAdviserId(user.classId) : null;
  if (input.status === 'needs_help' && row.state === 'active') {
    const admins = await listAdminIds(user.schoolId);
    await sendPush({
      kind: 'status',
      refId: input.alertId,
      userIds: adviser ? [adviser, ...admins] : admins,
      channelId: 'alerts-v1',
      title: 'Needs help',
      body: `${user.displayName} asked for help.`,
    });
  }
  if (input.status === 'safe' && adviser && user.role === 'student') {
    const [open] = await db
      .select({ id: missingFlag.id })
      .from(missingFlag)
      .where(
        and(
          eq(missingFlag.alertId, input.alertId),
          eq(missingFlag.studentId, user.id),
          isNull(missingFlag.foundAt),
        ),
      );
    if (open) {
      await sendPush({
        kind: 'status',
        refId: input.alertId,
        userIds: [adviser],
        channelId: 'general-v1',
        title: 'Please verify',
        body: `${user.displayName} reports safe. Please verify.`,
      });
    }
  }
  await classChanged(user.schoolId, user.role === 'student' ? user.classId : null);
  return { ok: true };
});
