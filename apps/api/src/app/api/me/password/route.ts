import { ChangePasswordInput } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { auth } from '@/server/auth';
import { requireUserBeforeGate } from '@/server/authz';
import { db } from '@/server/db';
import { user as userTable } from '@/server/db/schema';
import { HttpError, readBody, route } from '@/server/http';

export const POST = route(async (request) => {
  const user = await requireUserBeforeGate(request);
  const input = await readBody(request, ChangePasswordInput);
  try {
    await auth.api.changePassword({
      headers: request.headers,
      body: {
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: false,
      },
    });
  } catch {
    throw new HttpError(400, 'wrong_password', 'Your current password is wrong.');
  }
  await db.update(userTable).set({ mustChangePassword: false }).where(eq(userTable.id, user.id));
  return { ok: true };
});
