import { SettingsInput } from '@semblee/shared';
import { getCheckinInterval } from '@/features/status/queries';
import { requirePermission, requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { setting } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  await requireUser(request);
  return { checkinIntervalMinutes: await getCheckinInterval() };
});

export const PATCH = route(async (request) => {
  await requirePermission(request, 'settings.edit');
  const { checkinIntervalMinutes } = await readBody(request, SettingsInput);
  await db
    .insert(setting)
    .values({ id: 1, checkinIntervalMinutes })
    .onConflictDoUpdate({
      target: setting.id,
      set: { checkinIntervalMinutes, updatedAt: new Date() },
    });
  return { ok: true };
});
