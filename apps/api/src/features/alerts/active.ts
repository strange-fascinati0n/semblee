import { isActiveAlertFor } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { db } from '@/server/db';
import { alert } from '@/server/db/schema';

/** The school's active alert. Another school's alert never counts here. */
export async function getActiveAlert(schoolId: string) {
  const [row] = await db
    .select()
    .from(alert)
    .where(and(eq(alert.state, 'active'), eq(alert.schoolId, schoolId)));
  return row && isActiveAlertFor(row, schoolId) ? row : null;
}

export async function hasActiveAlert(schoolId: string): Promise<boolean> {
  return (await getActiveAlert(schoolId)) !== null;
}
