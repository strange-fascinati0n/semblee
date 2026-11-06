import { PinInput } from '@semblee/shared';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { pin } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { CHANNELS, publishChange } from '@/server/realtime';

export const POST = route(async (request) => {
  const admin = await requirePermission(request, 'pin.manage');
  const input = await readBody(request, PinInput);
  const [row] = await db
    .insert(pin)
    .values({ ...input, classId: input.classId ?? null, createdBy: admin.id })
    .returning({ id: pin.id });
  await publishChange([CHANNELS.plan], 'pins');
  return { id: row!.id };
});
