import { eq } from 'drizzle-orm';
import { temporaryPassword } from '@/features/accounts/service';
import { requireManagedUser } from '@/features/accounts/target';
import { setPassword } from '@/server/accounts';
import { db } from '@/server/db';
import { user } from '@/server/db/schema';
import { route } from '@/server/http';

export const POST = route<{ id: string }>(async (request, { id }) => {
  await requireManagedUser(request, id);
  const password = temporaryPassword();
  await setPassword(id, password);
  const [row] = await db
    .update(user)
    .set({ mustChangePassword: true })
    .where(eq(user.id, id))
    .returning();
  return {
    id,
    username: row!.username ?? '',
    displayName: row!.displayName,
    temporaryPassword: password,
  };
});
