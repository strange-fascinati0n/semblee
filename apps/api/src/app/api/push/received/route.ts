import { PushReceivedInput } from '@semblee/shared';
import { and, eq, inArray } from 'drizzle-orm';
import { requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { device, pushDelivery } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const POST = route(async (request) => {
  const user = await requireUser(request);
  const input = await readBody(request, PushReceivedInput);
  const mine = db.select({ id: device.id }).from(device).where(eq(device.userId, user.id));
  await db
    .update(pushDelivery)
    .set(input.event === 'opened' ? { openedAt: input.at } : { deviceReceivedAt: input.at })
    .where(and(eq(pushDelivery.id, input.deliveryId), inArray(pushDelivery.deviceId, mine)));
  return { ok: true };
});
