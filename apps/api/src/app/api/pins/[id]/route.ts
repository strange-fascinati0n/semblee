import { PinMoveInput, publishChannels } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { pin } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { publishChange } from '@/server/realtime';

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'pin.manage');
  await db
    .update(pin)
    .set(await readBody(request, PinMoveInput))
    .where(and(eq(pin.id, id), eq(pin.schoolId, admin.schoolId)));
  await publishChange(publishChannels(admin.schoolId, ['plan']), 'pins');
  return { ok: true };
});

export const DELETE = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'pin.manage');
  await db
    .update(pin)
    .set({ archivedAt: new Date() })
    .where(and(eq(pin.id, id), eq(pin.schoolId, admin.schoolId)));
  await publishChange(publishChannels(admin.schoolId, ['plan']), 'pins');
  return { ok: true };
});
