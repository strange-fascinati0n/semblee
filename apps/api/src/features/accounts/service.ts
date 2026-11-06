import {
  generateTemporaryPassword,
  withUsernameSuffix,
} from '@semblee/shared';
import { like } from 'drizzle-orm';
import { randomInt } from 'node:crypto';
import { db } from '@/server/db';
import { user } from '@/server/db/schema';

export function secureRandom(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

export function temporaryPassword(): string {
  return generateTemporaryPassword(secureRandom);
}

export async function takenUsernames(base: string): Promise<string[]> {
  const rows = await db
    .select({ username: user.username })
    .from(user)
    .where(like(user.username, `${base}%`));
  return rows.flatMap((row) => (row.username ? [row.username] : []));
}

export async function freeUsername(base: string): Promise<string> {
  return withUsernameSuffix(base, await takenUsernames(base));
}
