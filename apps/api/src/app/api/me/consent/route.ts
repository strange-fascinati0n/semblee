import { eq } from 'drizzle-orm';
import { requireUserBeforeGate } from '@/server/authz';
import { db } from '@/server/db';
import { user as userTable } from '@/server/db/schema';
import { route } from '@/server/http';

export const POST = route(async (request) => {
  const user = await requireUserBeforeGate(request);
  await db
    .update(userTable)
    .set({ consentAcceptedAt: new Date() })
    .where(eq(userTable.id, user.id));
  return { ok: true };
});
