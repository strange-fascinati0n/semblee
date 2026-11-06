import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  canManageUser,
  deactivatedMessage,
  firstSignInGate,
  generateTemporaryPassword,
  isValidNewPassword,
  suggestStudentUsername,
  suggestTeacherUsername,
  TEMP_PASSWORD_PATTERN,
  withUsernameSuffix,
} from './accounts/service';
import {
  alertTitle,
  applyStagePrefix,
  bannerKind,
  canStartAlert,
  canTransitionAlert,
  chunk,
  clockOffsetMs,
  correctDeviceTime,
  SEVERITY_META,
} from './alerts/service';
import { ApiError, apiErrorFrom, FRIENDLY_ERROR, parseApiResponse } from './api-client';
import { can } from './permissions';
import { ringExpiry, ringOutcome, ringOutcomeText } from './ring/service';
import { validateUpload } from './uploads/service';

describe('usernames', () => {
  it('suggests firstname.lastname, dropping accents and spaces', () => {
    expect(suggestStudentUsername('Ana', 'Cruz')).toBe('ana.cruz');
    expect(suggestStudentUsername('José María', 'dela Cruz')).toBe('josemaria.delacruz');
  });

  it('suggests initial and surname for teachers, skipping titles', () => {
    expect(suggestTeacherUsername('Juan Reyes')).toBe('jreyes');
    expect(suggestTeacherUsername('Mr. Reyes')).toBe('reyes');
  });

  it('adds the lowest free number', () => {
    expect(withUsernameSuffix('ana.cruz', [])).toBe('ana.cruz');
    expect(withUsernameSuffix('ana.cruz', ['ana.cruz'])).toBe('ana.cruz2');
    expect(withUsernameSuffix('ana.cruz', ['ana.cruz', 'ana.cruz2'])).toBe('ana.cruz3');
  });
});

describe('passwords', () => {
  it('generates two words and two digits', () => {
    for (let i = 0; i < 50; i++) {
      expect(generateTemporaryPassword(Math.random)).toMatch(TEMP_PASSWORD_PATTERN);
    }
    expect(generateTemporaryPassword(() => 0)).toBe('river-river-00');
  });

  it('checks new password rules', () => {
    expect(isValidNewPassword('secret123')).toBe(true);
    expect(isValidNewPassword('short1')).toBe(false);
    expect(isValidNewPassword('nodigitshere')).toBe(false);
    expect(isValidNewPassword('12345678')).toBe(false);
  });
});

describe('canManageUser', () => {
  const admin = { id: 'a', role: 'admin' } as const;
  const teacher = { id: 't', role: 'teacher', classId: 'c1' } as const;
  const inClass = { id: 's', role: 'student', classId: 'c1' } as const;
  const otherClass = { id: 's2', role: 'student', classId: 'c2' } as const;

  it('lets admins manage teachers and any student', () => {
    expect(canManageUser(admin, { id: 't', role: 'teacher', classId: 'c1' })).toBe(true);
    expect(canManageUser(admin, otherClass)).toBe(true);
    expect(canManageUser(admin, { id: 'b', role: 'admin', classId: null })).toBe(false);
  });

  it('limits teachers to their own class', () => {
    expect(canManageUser(teacher, inClass)).toBe(true);
    expect(canManageUser(teacher, otherClass)).toBe(false);
    expect(canManageUser(teacher, { id: 't2', role: 'teacher', classId: 'c1' })).toBe(false);
  });

  it('blocks students, deactivated actors and yourself', () => {
    expect(canManageUser({ id: 'x', role: 'student' }, inClass)).toBe(false);
    expect(canManageUser({ ...admin, archivedAt: new Date() }, inClass)).toBe(false);
    expect(canManageUser(admin, { id: 'a', role: 'teacher', classId: null })).toBe(false);
  });
});

describe('first sign-in gate', () => {
  it('asks for consent, then the password change', () => {
    expect(firstSignInGate({ consentAcceptedAt: null, mustChangePassword: true })).toBe(
      'consent_required',
    );
    expect(firstSignInGate({ consentAcceptedAt: new Date(), mustChangePassword: true })).toBe(
      'password_change_required',
    );
    expect(
      firstSignInGate({ consentAcceptedAt: new Date(), mustChangePassword: false }),
    ).toBeNull();
  });

  it('words the turned-off message by role', () => {
    expect(deactivatedMessage('student')).toContain('adviser');
    expect(deactivatedMessage('teacher')).toContain('health office');
  });
});

describe('alerts', () => {
  it('allows one active alert', () => {
    expect(canStartAlert(0)).toBe(true);
    expect(canStartAlert(1)).toBe(false);
  });

  it('lets only an active alert change', () => {
    expect(canTransitionAlert('active', 'end')).toBe(true);
    expect(canTransitionAlert('active', 'cancel')).toBe(true);
    expect(canTransitionAlert('ended', 'cancel')).toBe(false);
    expect(canTransitionAlert('cancelled', 'update')).toBe(false);
  });

  it('labels severities', () => {
    expect(alertTitle('fire', 'critical')).toBe('FIRE · CRITICAL');
    expect(SEVERITY_META.advisory.label).toBe('Advisory');
  });

  it('prefixes TEST before launch, once', () => {
    expect(applyStagePrefix('Evacuate', 'prelaunch')).toBe('TEST · Evacuate');
    expect(applyStagePrefix('TEST · Evacuate', 'prelaunch')).toBe('TEST · Evacuate');
    expect(applyStagePrefix('Evacuate', 'live')).toBe('Evacuate');
  });

  it('corrects device time by the clock offset', () => {
    const offset = clockOffsetMs({
      sentAtDevice: 10_000,
      serverTime: 5_100,
      receivedAtDevice: 10_200,
    });
    expect(offset).toBe(5_000);
    expect(correctDeviceTime(15_000, offset)).toBe(10_000);
  });

  it('batches pushes by 100', () => {
    const items = Array.from({ length: 250 }, (_, i) => i);
    expect(chunk(items, 100).map((part) => part.length)).toEqual([100, 100, 50]);
  });

  it('chooses the banner', () => {
    const now = new Date('2026-11-06T03:00:00Z');
    expect(bannerKind(null, now)).toBe('none');
    expect(bannerKind({ state: 'active', endedAt: null }, now)).toBe('active');
    expect(bannerKind({ state: 'ended', endedAt: '2026-11-06T02:40:00Z' }, now)).toBe('all_clear');
    expect(bannerKind({ state: 'cancelled', endedAt: '2026-11-06T02:40:00Z' }, now)).toBe(
      'cancelled',
    );
    expect(bannerKind({ state: 'ended', endedAt: '2026-11-06T02:20:00Z' }, now)).toBe('none');
  });
});

describe('ring', () => {
  const sentAt = new Date('2026-11-06T02:00:00Z');
  const command = { sentAt, dismissedAt: null, expiresAt: ringExpiry(sentAt) };

  it('expires after two minutes', () => {
    expect(ringOutcome(command, new Date(sentAt.getTime() + 119_000))).toBe('ringing');
    expect(ringOutcome(command, new Date(sentAt.getTime() + 120_000))).toBe('no_response');
  });

  it('reports when it was heard', () => {
    const heard = { ...command, dismissedAt: new Date('2026-11-06T02:42:00Z') };
    expect(ringOutcome(heard, new Date('2026-11-06T09:00:00Z'))).toBe('heard');
    expect(ringOutcomeText(heard, sentAt)).toBe('Heard at 10:42 AM');
  });
});

describe('announcement scope', () => {
  it('limits teachers to their own class', () => {
    const teacher = { id: 't', role: 'teacher', classId: 'c1' } as const;
    expect(can(teacher, 'announcement.send', { kind: 'class', classId: 'c1' })).toBe(true);
    expect(can(teacher, 'announcement.send', { kind: 'class', classId: 'c2' })).toBe(false);
    expect(can(teacher, 'announcement.send', { kind: 'all' })).toBe(false);
    expect(can({ id: 'a', role: 'admin' }, 'announcement.send', { kind: 'all' })).toBe(true);
  });
});

describe('validateUpload', () => {
  const ok = { fileName: 'plan.png', contentType: 'image/png', size: 1000 };

  it('accepts JPEG and PNG', () => {
    expect(validateUpload(ok)).toEqual({ ok: true, ext: 'png' });
    expect(validateUpload({ ...ok, contentType: 'image/jpeg' })).toEqual({ ok: true, ext: 'jpg' });
  });

  it('rejects wrong type, oversize and path-like names', () => {
    expect(validateUpload({ ...ok, contentType: 'application/pdf' }).ok).toBe(false);
    expect(validateUpload({ ...ok, size: 10 * 1024 * 1024 + 1 }).ok).toBe(false);
    expect(validateUpload({ ...ok, fileName: '../../etc/passwd' }).ok).toBe(false);
    expect(validateUpload({ ...ok, fileName: 'a\\b.png' }).ok).toBe(false);
  });
});

describe('API client response validation', () => {
  it('turns a malformed response into a friendly error', () => {
    const schema = z.object({ id: z.string() });
    expect(parseApiResponse(schema, { id: 'x' })).toEqual({ id: 'x' });
    try {
      parseApiResponse(schema, { nope: true });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).message).toBe(FRIENDLY_ERROR);
    }
  });

  it('reads the error code and message from a failed response', () => {
    const error = apiErrorFrom(403, { error: 'consent_required', message: 'Accept first.' });
    expect(error.code).toBe('consent_required');
    expect(error.message).toBe('Accept first.');
    expect(apiErrorFrom(500, null).message).toBe(FRIENDLY_ERROR);
  });
});
