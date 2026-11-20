import { canMarkFound, FoundInput } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { requireActiveAlert, requireStudent } from '@/features/status/target';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { missingFlag, statusReport } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const { actor, student } = await requireStudent(request, id, 'missing.flag');
  const alert = await requireActiveAlert(actor.schoolId);
  const { note } = await readBody(request, FoundInput);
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
  if (!open || !canMarkFound(true, note)) throw conflict('This student isn’t flagged Missing.');

  const now = new Date();
  await db
    .update(missingFlag)
    .set({ foundAt: now, foundBy: actor.id, foundNote: note })
    .where(eq(missingFlag.id, open.id));
  // Found restarts the check-in clock, so the student doesn't turn Overdue from an old report.
  await db.insert(statusReport).values({
    alertId: alert.id,
    userId: id,
    status: 'safe',
    source: actor.role === 'admin' ? 'admin' : 'teacher',
    note,
    createdAt: now,
  });
  await classChanged(actor.schoolId, student.classId);
  return { ok: true };
});
