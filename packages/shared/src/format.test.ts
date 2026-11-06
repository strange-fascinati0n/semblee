import { describe, expect, it } from 'vitest';
import {
  formatCountdown,
  formatDate,
  formatDateTime,
  formatPhone,
  formatTime,
  manilaDateKey,
  normalizePhone,
} from './format';

describe('Manila dates', () => {
  it('moves to the next date at Manila midnight, not UTC midnight', () => {
    expect(manilaDateKey('2026-11-06T15:59:59Z')).toBe('2026-11-06');
    expect(manilaDateKey('2026-11-06T16:00:00Z')).toBe('2026-11-07');
  });

  it('formats date and time in Manila', () => {
    const value = '2026-11-06T02:42:00Z';
    expect(formatDate(value)).toBe('Nov 6, 2026');
    expect(formatTime(value)).toBe('10:42 AM');
    expect(formatDateTime(value)).toBe('Nov 6, 2026 · 10:42 AM');
  });

  it('handles noon and midnight', () => {
    expect(formatTime('2026-11-06T04:00:00Z')).toBe('12:00 PM');
    expect(formatTime('2026-11-06T16:05:00Z')).toBe('12:05 AM');
  });
});

describe('phones', () => {
  it('normalizes to dialable digits', () => {
    expect(normalizePhone('+63 917 123 4567')).toBe('09171234567');
    expect(normalizePhone('0917-123-4567')).toBe('09171234567');
    expect(normalizePhone('911')).toBe('911');
  });

  it('formats mobile, landline and short numbers', () => {
    expect(formatPhone('09171234567')).toBe('0917 123 4567');
    expect(formatPhone('0281234567')).toBe('(02) 8123 4567');
    expect(formatPhone('81234567')).toBe('8123 4567');
    expect(formatPhone('911')).toBe('911');
  });
});

describe('formatCountdown', () => {
  it('shows minutes and seconds and stops at zero', () => {
    expect(formatCountdown(272_000)).toBe('4:32');
    expect(formatCountdown(-5)).toBe('0:00');
  });
});
