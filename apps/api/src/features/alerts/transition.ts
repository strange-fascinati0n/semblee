import { canTransitionAlert, type AlertAction } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { db } from '@/server/db';
import { alert } from '@/server/db/schema';
import { conflict, notFound } from '@/server/http';

export async function requireTransition(id: string, action: AlertAction, schoolId: string) {
  const [row] = await db
    .select()
    .from(alert)
    .where(and(eq(alert.id, id), eq(alert.schoolId, schoolId)));
  if (!row) throw notFound();
  if (!canTransitionAlert(row.state, action)) throw conflict('This alert has already ended.');
  return row;
}
