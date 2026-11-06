import { describe, expect, it, vi } from 'vitest';

vi.mock('./db', () => ({ db: {} }));

const { isSignInBlocked, nextTryRecord, SIGN_IN_WINDOW_SECONDS } = await import('./sign-in-limit');

describe('sign-in limit', () => {
  it('blocks after five failures inside the window', () => {
    expect(isSignInBlocked(null, 100)).toBe(false);
    expect(isSignInBlocked({ count: 4, lastRequest: 100 }, 101)).toBe(false);
    expect(isSignInBlocked({ count: 5, lastRequest: 100 }, 101)).toBe(true);
  });

  it('lets the student try again after five minutes', () => {
    const record = { count: 5, lastRequest: 100 };
    expect(isSignInBlocked(record, 100 + SIGN_IN_WINDOW_SECONDS)).toBe(false);
    expect(nextTryRecord(record, 100 + SIGN_IN_WINDOW_SECONDS).count).toBe(1);
  });

  it('counts failures in a row', () => {
    expect(nextTryRecord(null, 100)).toEqual({ count: 1, lastRequest: 100 });
    expect(nextTryRecord({ count: 2, lastRequest: 100 }, 110)).toEqual({
      count: 3,
      lastRequest: 110,
    });
  });
});
