import { DeviceInput } from '@semblee/shared';
import { requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { device } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const POST = route(async (request) => {
  const user = await requireUser(request);
  const input = await readBody(request, DeviceInput);
  const values = { ...input, userId: user.id, lastSeenAt: new Date() };
  await db
    .insert(device)
    .values(values)
    .onConflictDoUpdate({ target: device.expoPushToken, set: values });
  return { ok: true };
});
