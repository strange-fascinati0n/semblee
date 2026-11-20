import { internalEmail, type Role } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { auth } from './auth';
import { db } from './db';
import { user } from './db/schema';

/**
 * Creates a credential account directly: public sign-up stays disabled. Better Auth only writes
 * the fields its config declares, so the school is set right after, before anyone can sign in.
 */
export async function createAccount(input: {
  schoolId: string;
  username: string;
  displayName: string;
  role: Role;
  password: string;
  mustChangePassword: boolean;
}): Promise<string> {
  const context = await auth.$context;
  const created = await context.internalAdapter.createUser(
    {
      email: internalEmail(input.username),
      name: input.displayName,
      username: input.username,
      displayUsername: input.username,
      role: input.role,
      displayName: input.displayName,
      mustChangePassword: input.mustChangePassword,
    },
    { method: 'admin' },
  );
  await context.internalAdapter.linkAccount({
    accountId: created.id,
    providerId: 'credential',
    userId: created.id,
    password: await context.password.hash(input.password),
  });
  try {
    await db.update(user).set({ schoolId: input.schoolId }).where(eq(user.id, created.id));
  } catch (error) {
    // Never leave a person in the wrong school: turn the account off and fail the request.
    await db.update(user).set({ archivedAt: new Date() }).where(eq(user.id, created.id));
    throw error;
  }
  return created.id;
}

export async function setPassword(userId: string, password: string): Promise<void> {
  const context = await auth.$context;
  await context.internalAdapter.updatePassword(userId, await context.password.hash(password));
  await context.internalAdapter.deleteUserSessions(userId);
}

export async function revokeSessions(userId: string): Promise<void> {
  const context = await auth.$context;
  await context.internalAdapter.deleteUserSessions(userId);
}
