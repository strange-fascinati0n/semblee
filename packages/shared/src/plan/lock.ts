export const LOCK_STALE_MS = 10 * 60_000;

export function isLockStale(heartbeatAt: Date, now: Date): boolean {
  return now.getTime() - heartbeatAt.getTime() >= LOCK_STALE_MS;
}

export type LockInput = {
  holderId: string | null;
  heartbeatAt: Date | null;
  adminId: string;
  now: Date;
  takeOver: boolean;
};

/** Whether this admin ends up holding the edit lock. */
export function acquiresLock(input: LockInput): boolean {
  if (!input.holderId || !input.heartbeatAt) return true;
  if (input.holderId === input.adminId) return true;
  return input.takeOver && isLockStale(input.heartbeatAt, input.now);
}
