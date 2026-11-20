import { PinInput, publishChannels } from '@semblee/shared';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { pin } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { publishChange } from '@/server/realtime';

export const POST = route(async (request) => {
  const input = await readBody(request, PinInput);
  // A meet-up pin's class must be in the admin's school; the class scope checks that.
  const admin = await requirePermission(
    request,
    'pin.manage',
    input.classId ? { kind: 'class', classId: input.classId } : undefined,
  );
  const [row] = await db
    .insert(pin)
    .values({
      ...input,
      classId: input.classId ?? null,
      createdBy: admin.id,
      schoolId: admin.schoolId,
    })
    .returning({ id: pin.id });
  await publishChange(publishChannels(admin.schoolId, ['plan']), 'pins');
  return { id: row!.id };
});
