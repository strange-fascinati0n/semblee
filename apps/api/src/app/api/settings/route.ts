import { SettingsInput } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { getCheckinInterval } from '@/features/status/queries';
import { requirePermission, requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { school, setting } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { getSchool } from '@/server/school';

/** The signed-in user's own school's settings. */
export const GET = route(async (request) => {
  const user = await requireUser(request);
  const [checkinIntervalMinutes, own] = await Promise.all([
    getCheckinInterval(user.schoolId),
    getSchool(user.schoolId),
  ]);
  return { checkinIntervalMinutes, evacuationArea: own.evacuationArea };
});

export const PATCH = route(async (request) => {
  const admin = await requirePermission(request, 'settings.edit');
  const { checkinIntervalMinutes, evacuationArea } = await readBody(request, SettingsInput);
  await db
    .insert(setting)
    .values({ checkinIntervalMinutes, schoolId: admin.schoolId })
    .onConflictDoUpdate({
      target: setting.schoolId,
      set: { checkinIntervalMinutes, updatedAt: new Date() },
    });
  // Older app builds send only the interval; the area then stays as it is.
  if (evacuationArea !== undefined) {
    await db.update(school).set({ evacuationArea }).where(eq(school.id, admin.schoolId));
  }
  return { ok: true };
});
