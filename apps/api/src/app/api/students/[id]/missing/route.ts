import { canFlagMissing } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { attendanceToday, listAdminIds } from '@/features/status/queries';
import { requireActiveAlert, requireStudent } from '@/features/status/target';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { missingFlag } from '@/server/db/schema';
import { conflict, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const { actor, student } = await requireStudent(request, id, 'missing.flag');
  const alert = await requireActiveAlert(actor.schoolId);
  const [open] = await db
    .select({ id: missingFlag.id })
    .from(missingFlag)
    .where(
      and(
        eq(missingFlag.alertId, alert.id),
        eq(missingFlag.studentId, id),
        isNull(missingFlag.foundAt),
      ),
    );
  const attendance = (await attendanceToday([id])).get(id) ?? null;
  if (!canFlagMissing(attendance, Boolean(open))) {
    throw conflict('This student can’t be flagged Missing.');
  }
  await db.insert(missingFlag).values({ alertId: alert.id, studentId: id, flaggedBy: actor.id });
  await sendPush({
    kind: 'status',
    refId: alert.id,
    userIds: await listAdminIds(actor.schoolId),
    channelId: 'alerts-v1',
    title: 'Student missing',
    body: `${student.displayName} was flagged Missing.`,
  });
  await classChanged(actor.schoolId, student.classId);
  return { ok: true };
});
