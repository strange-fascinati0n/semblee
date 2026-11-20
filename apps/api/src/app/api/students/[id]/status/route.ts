import { StatusOverrideInput } from '@semblee/shared';
import { requireActiveAlert, requireStudent } from '@/features/status/target';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { statusReport } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const { actor, student } = await requireStudent(request, id, 'status.override');
  const alert = await requireActiveAlert(actor.schoolId);
  const input = await readBody(request, StatusOverrideInput);
  await db.insert(statusReport).values({
    alertId: alert.id,
    userId: id,
    status: input.status,
    source: actor.role === 'admin' ? 'admin' : 'teacher',
    note: input.note || null,
  });
  await classChanged(actor.schoolId, student.classId);
  return { ok: true };
});
