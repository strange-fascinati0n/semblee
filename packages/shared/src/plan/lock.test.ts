import { describe, expect, it } from 'vitest';
import { acquiresLock, isLockStale } from './lock';

const now = new Date('2026-11-06T02:10:00Z');
const old = new Date('2026-11-06T02:00:00Z');
const fresh = new Date('2026-11-06T02:09:00Z');

describe('plan edit lock', () => {
  it('goes stale after ten idle minutes', () => {
    expect(isLockStale(old, now)).toBe(true);
    expect(isLockStale(fresh, now)).toBe(false);
  });

  it('lets a free lock or your own lock through', () => {
    const base = { adminId: 'a', now, takeOver: false };
    expect(acquiresLock({ ...base, holderId: null, heartbeatAt: null })).toBe(true);
    expect(acquiresLock({ ...base, holderId: 'a', heartbeatAt: fresh })).toBe(true);
  });

  it('allows take-over only when stale and confirmed', () => {
    const base = { adminId: 'a', now, holderId: 'b' };
    expect(acquiresLock({ ...base, heartbeatAt: fresh, takeOver: true })).toBe(false);
    expect(acquiresLock({ ...base, heartbeatAt: old, takeOver: false })).toBe(false);
    expect(acquiresLock({ ...base, heartbeatAt: old, takeOver: true })).toBe(true);
  });
});
