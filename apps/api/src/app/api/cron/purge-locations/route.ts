import { and, inArray, isNull, lt, or } from 'drizzle-orm';
import { env } from '@/env';
import { db } from '@/server/db';
import { alert, studentLocation } from '@/server/db/schema';
import { forbidden, route } from '@/server/http';

/** Deletes locations 24 h after their alert ended, and manual shares 24 h after sharing. */
export const GET = route(async (request) => {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) throw forbidden();
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const ended = db.select({ id: alert.id }).from(alert).where(lt(alert.endedAt, cutoff));
  const deleted = await db
    .delete(studentLocation)
    .where(
      or(
        inArray(studentLocation.alertId, ended),
        and(isNull(studentLocation.alertId), lt(studentLocation.sharedAt, cutoff)),
      ),
    )
    .returning({ id: studentLocation.id });
  return { deleted: deleted.length };
});
