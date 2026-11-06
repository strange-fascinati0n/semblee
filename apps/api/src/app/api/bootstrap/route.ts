import { BootstrapInput } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { timingSafeEqual } from 'node:crypto';
import { env } from '@/env';
import { createAccount } from '@/server/accounts';
import { db } from '@/server/db';
import { user } from '@/server/db/schema';
import { conflict, forbidden, readBody, route } from '@/server/http';

function tokenMatches(request: Request): boolean {
  const expected = env.BOOTSTRAP_TOKEN;
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/** One-time: creates the first admin, and refuses once any admin exists. */
export const POST = route(async (request) => {
  if (!tokenMatches(request)) throw forbidden();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.role, 'admin'));
  if (existing) throw conflict('An admin already exists.', 'already_bootstrapped');

  const input = await readBody(request, BootstrapInput);
  await createAccount({
    username: input.username,
    displayName: input.displayName,
    role: 'admin',
    password: input.password,
    mustChangePassword: false,
  });
  return { ok: true };
});
