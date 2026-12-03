import { describe, expect, it } from 'vitest';
import { ACTIONS, can, type Action, type Actor } from './permissions';

const student: Actor = { id: 's1', role: 'student' };
const teacher: Actor = { id: 't1', role: 'teacher', classId: 'c1' };
const admin: Actor = { id: 'a1', role: 'admin' };

const CLASS_STAFF: Action[] = [
  'roster.view',
  'student.manage',
  'attendance.mark',
  'status.override',
  'missing.flag',
  'ring.send',
  'announcement.send',
];
const ADMIN_ONLY: Action[] = [
  'meetup.review',
  'alert.manage',
  'plan.edit',
  'pin.manage',
  'hotline.edit',
  'teacher.manage',
  'settings.edit',
];

describe('can', () => {
  it('denies everything when signed out or deactivated', () => {
    for (const action of ACTIONS) {
      expect(can(null, action)).toBe(false);
      expect(can({ ...admin, archivedAt: new Date() }, action)).toBe(false);
    }
  });

  it('gives own-scope actions only over oneself', () => {
    for (const action of ['profile.edit', 'status.report', 'location.share'] as Action[]) {
      expect(can(student, action, { kind: 'own', userId: 's1' })).toBe(true);
      expect(can(student, action, { kind: 'own', userId: 's2' })).toBe(false);
      expect(can(admin, action, { kind: 'own', userId: 's1' })).toBe(false);
    }
  });

  it('lets everyone read the plan, hotlines and summary', () => {
    for (const action of [
      'plan.view',
      'hotline.view',
      'summary.view',
      'summary.names',
    ] as Action[]) {
      for (const user of [student, teacher, admin]) expect(can(user, action)).toBe(true);
    }
  });

  it('scopes class staff actions', () => {
    for (const action of CLASS_STAFF) {
      expect(can(student, action, { kind: 'class', classId: 'c1' })).toBe(false);
      expect(can(teacher, action, { kind: 'class', classId: 'c1' })).toBe(true);
      expect(can(teacher, action, { kind: 'class', classId: 'c2' })).toBe(false);
      expect(can(admin, action, { kind: 'class', classId: 'c2' })).toBe(true);
    }
  });

  it('denies a teacher with no class', () => {
    expect(
      can({ id: 't2', role: 'teacher' }, 'roster.view', { kind: 'class', classId: 'c1' }),
    ).toBe(false);
  });

  it('reserves admin actions', () => {
    for (const action of ADMIN_ONLY) {
      expect(can(student, action)).toBe(false);
      expect(can(teacher, action)).toBe(false);
      expect(can(admin, action)).toBe(true);
    }
  });

  it('allows meet-up requests for teachers only', () => {
    expect(can(student, 'meetup.request')).toBe(false);
    expect(can(admin, 'meetup.request')).toBe(false);
    expect(can(teacher, 'meetup.request', { kind: 'class', classId: 'c1' })).toBe(true);
    expect(can(teacher, 'meetup.request', { kind: 'class', classId: 'c2' })).toBe(false);
  });

  it('limits contact views: own always, admins only during an active alert', () => {
    const card = { kind: 'own', userId: 's1' } as const;
    expect(can(student, 'contact.view', card)).toBe(true);
    expect(can(student, 'contact.view', { kind: 'own', userId: 's2' })).toBe(false);
    expect(can(teacher, 'contact.view', card, { alertActive: true })).toBe(false);
    expect(can(admin, 'contact.view', card)).toBe(false);
    expect(can(admin, 'contact.view', card, { alertActive: true })).toBe(true);
    expect(can(admin, 'contact.view', { kind: 'own', userId: 'a1' })).toBe(true);
  });

  it('limits location views to an active alert', () => {
    const scope = { kind: 'class', classId: 'c1' } as const;
    expect(can(teacher, 'location.view', scope)).toBe(false);
    expect(can(teacher, 'location.view', scope, { alertActive: true })).toBe(true);
    expect(
      can(teacher, 'location.view', { kind: 'class', classId: 'c2' }, { alertActive: true }),
    ).toBe(false);
    expect(can(admin, 'location.view', scope, { alertActive: true })).toBe(true);
    expect(can(student, 'location.view', scope, { alertActive: true })).toBe(false);
  });
});

describe('dashboard.view permission', () => {
  const student = { id: 's', role: 'student' as const };
  const teacher = { id: 't', role: 'teacher' as const, classId: 'c1' };
  const admin = { id: 'a', role: 'admin' as const };

  it('students never', () => {
    expect(can(student, 'dashboard.view')).toBe(false);
    expect(can(student, 'dashboard.view', { kind: 'class', classId: 'c1' })).toBe(false);
  });

  it('teachers only their own class', () => {
    expect(can(teacher, 'dashboard.view')).toBe(true);
    expect(can(teacher, 'dashboard.view', { kind: 'class', classId: 'c1' })).toBe(true);
    expect(can(teacher, 'dashboard.view', { kind: 'class', classId: 'c2' })).toBe(false);
    expect(
      can({ ...teacher, classId: null }, 'dashboard.view', { kind: 'class', classId: 'c1' }),
    ).toBe(false);
  });

  it('admins the whole school', () => {
    expect(can(admin, 'dashboard.view', { kind: 'all' })).toBe(true);
    expect(can(admin, 'dashboard.view', { kind: 'class', classId: 'c2' })).toBe(true);
  });
});

describe('chat permissions', () => {
  it('everyone may use chat; only admins review reported chats', () => {
    expect(can({ id: 's', role: 'student' }, 'chat.use')).toBe(true);
    expect(can({ id: 't', role: 'teacher', classId: 'c1' }, 'chat.use')).toBe(true);
    expect(can({ id: 's', role: 'student' }, 'chat.review')).toBe(false);
    expect(can({ id: 't', role: 'teacher', classId: 'c1' }, 'chat.review')).toBe(false);
    expect(can({ id: 'a', role: 'admin' }, 'chat.review', { kind: 'all' })).toBe(true);
  });
});

describe('hazard reports', () => {
  const other: Actor = { id: 't2', role: 'teacher', classId: 'c2' };

  it('students and advisers file their own; admins do not', () => {
    expect(can(student, 'hazard.report', { kind: 'own', userId: 's1' })).toBe(true);
    expect(can(student, 'hazard.report', { kind: 'own', userId: 's2' })).toBe(false);
    expect(can(teacher, 'hazard.report', { kind: 'own', userId: 't1' })).toBe(true);
    expect(can(admin, 'hazard.report')).toBe(false);
  });

  it('students see their own, advisers their class, admins all', () => {
    expect(can(student, 'hazard.view', { kind: 'own', userId: 's1' })).toBe(true);
    expect(can(student, 'hazard.view', { kind: 'own', userId: 's2' })).toBe(false);
    expect(can(student, 'hazard.view', { kind: 'class', classId: 'c1' })).toBe(false);
    expect(can(teacher, 'hazard.view', { kind: 'class', classId: 'c1' })).toBe(true);
    expect(can(other, 'hazard.view', { kind: 'class', classId: 'c1' })).toBe(false);
    expect(can(admin, 'hazard.view', { kind: 'all' })).toBe(true);
  });

  it('only admins review', () => {
    expect(can(student, 'hazard.review')).toBe(false);
    expect(can(teacher, 'hazard.review')).toBe(false);
    expect(can(admin, 'hazard.review')).toBe(true);
  });

  it('an archived user is denied', () => {
    const gone = new Date();
    expect(can({ ...student, archivedAt: gone }, 'hazard.report')).toBe(false);
    expect(can({ ...teacher, archivedAt: gone }, 'hazard.view')).toBe(false);
    expect(can({ ...admin, archivedAt: gone }, 'hazard.review')).toBe(false);
  });
});
