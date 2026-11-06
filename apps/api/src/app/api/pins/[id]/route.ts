import { PinMoveInput } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { pin } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { CHANNELS, publishChange } from '@/server/realtime';

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  await requirePermission(request, 'pin.manage');
  await db
    .update(pin)
    .set(await readBody(request, PinMoveInput))
    .where(eq(pin.id, id));
  await publishChange([CHANNELS.plan], 'pins');
  return { ok: true };
});

export const DELETE = route<{ id: string }>(async (request, { id }) => {
  await requirePermission(request, 'pin.manage');
  await db.update(pin).set({ archivedAt: new Date() }).where(eq(pin.id, id));
  await publishChange([CHANNELS.plan], 'pins');
  return { ok: true };
});
