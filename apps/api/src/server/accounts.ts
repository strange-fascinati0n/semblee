import { internalEmail, type Role } from '@semblee/shared';
import { auth } from './auth';

/** Creates a credential account directly: public sign-up stays disabled. */
export async function createAccount(input: {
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
