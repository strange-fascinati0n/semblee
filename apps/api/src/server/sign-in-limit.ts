import { eq } from 'drizzle-orm';
import { db } from './db';
import { rateLimit } from './db/schema';

export const SIGN_IN_MAX_TRIES = 5;
export const SIGN_IN_WINDOW_SECONDS = 5 * 60;

export type TryRecord = { count: number; lastRequest: number };

/** Blocked once five failures fall inside the window; the window restarts after a quiet period. */
export function isSignInBlocked(record: TryRecord | null, nowSeconds: number): boolean {
  if (!record) return false;
  if (nowSeconds - record.lastRequest >= SIGN_IN_WINDOW_SECONDS) return false;
  return record.count >= SIGN_IN_MAX_TRIES;
}

export function nextTryRecord(record: TryRecord | null, nowSeconds: number): TryRecord {
  const stale = !record || nowSeconds - record.lastRequest >= SIGN_IN_WINDOW_SECONDS;
  return { count: stale ? 1 : record.count + 1, lastRequest: nowSeconds };
}

const keyFor = (username: string) => `sign-in:${username.trim().toLowerCase()}`;
const nowSeconds = () => Math.floor(Date.now() / 1000);

async function read(key: string): Promise<TryRecord | null> {
  const [row] = await db
    .select({ count: rateLimit.count, lastRequest: rateLimit.lastRequest })
    .from(rateLimit)
    .where(eq(rateLimit.key, key));
  return row ?? null;
}

export async function signInBlocked(username: string): Promise<boolean> {
  return isSignInBlocked(await read(keyFor(username)), nowSeconds());
}

export async function recordSignInFailure(username: string): Promise<void> {
  const key = keyFor(username);
  const next = nextTryRecord(await read(key), nowSeconds());
  await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, ...next })
    .onConflictDoUpdate({ target: rateLimit.key, set: next });
}

export async function clearSignInFailures(username: string): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, keyFor(username)));
}
