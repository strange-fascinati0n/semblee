import { countAlertStatuses } from '@semblee/shared';
import { and, count, eq, isNotNull } from 'drizzle-orm';
import { toAlertView } from '@/features/alerts/queries';
import { attendanceToday, listStudents, loadStatuses } from '@/features/status/queries';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { alert, pushDelivery } from '@/server/db/schema';
import { notFound, route } from '@/server/http';
import { checkPushReceipts } from '@/server/push';

export const GET = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'alert.manage');
  const [row] = await db
    .select()
    .from(alert)
    .where(and(eq(alert.id, id), eq(alert.schoolId, admin.schoolId)));
  if (!row) throw notFound();
  await checkPushReceipts();

  const students = await listStudents({ schoolId: admin.schoolId });
  const ids = students.map((student) => student.id);
  const statuses = await loadStatuses(row, ids, await attendanceToday(ids));
  const [sent, received] = await Promise.all([
    db.select({ total: count() }).from(pushDelivery).where(eq(pushDelivery.refId, id)),
    db
      .select({ total: count() })
      .from(pushDelivery)
      .where(and(eq(pushDelivery.refId, id), isNotNull(pushDelivery.deviceReceivedAt))),
  ]);
  return {
    alert: await toAlertView(row),
    sent: sent[0]?.total ?? 0,
    received: received[0]?.total ?? 0,
    counts: countAlertStatuses(ids.map((student) => statuses.get(student)!.status)),
  };
});
