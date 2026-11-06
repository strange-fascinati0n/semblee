import { canTransitionAlert, type AlertAction } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db';
import { alert } from '@/server/db/schema';
import { conflict, notFound } from '@/server/http';

export async function requireTransition(id: string, action: AlertAction) {
  const [row] = await db.select().from(alert).where(eq(alert.id, id));
  if (!row) throw notFound();
  if (!canTransitionAlert(row.state, action)) throw conflict('This alert has already ended.');
  return row;
}
