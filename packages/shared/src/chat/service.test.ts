import { describe, expect, it } from 'vitest';
import { MessageInput } from './schema';
import {
  canPair,
  canRead,
  canReview,
  canSend,
  canStart,
  lastQuietWindow,
  messagePushTitle,
  pushAllowedAt,
  replyAllowed,
  unreadCount,
  type ChatActor,
} from './service';

const adviser: ChatActor = { id: 't1', role: 'teacher', classId: 'c1' };
const otherTeacher: ChatActor = { id: 't2', role: 'teacher', classId: 'c2' };
const noClassTeacher: ChatActor = { id: 't3', role: 'teacher', classId: null };
const admin: ChatActor = { id: 'a1', role: 'admin', classId: null };
const student: ChatActor = { id: 's1', role: 'student', classId: 'c1' };
const classmate: ChatActor = { id: 's2', role: 'student', classId: 'c1' };
const otherStudent: ChatActor = { id: 's3', role: 'student', classId: 'c2' };

describe('canPair', () => {
  it('pairs staff with staff', () => {
    expect(canPair(adviser, otherTeacher)).toBe(true);
    expect(canPair(admin, noClassTeacher)).toBe(true);
  });

  it('pairs an adviser only with their own students', () => {
    expect(canPair(adviser, student)).toBe(true);
    expect(canPair(student, adviser)).toBe(true);
    expect(canPair(otherTeacher, student)).toBe(false);
    expect(canPair(noClassTeacher, student)).toBe(false);
  });

  it('pairs an admin with any student', () => {
    expect(canPair(admin, otherStudent)).toBe(true);
  });

  it('never pairs two students, or someone with themselves', () => {
    expect(canPair(student, classmate)).toBe(false);
    expect(canPair(student, otherStudent)).toBe(false);
    expect(canPair(adviser, adviser)).toBe(false);
  });
});

describe('canStart', () => {
  it('lets a student start only with their adviser', () => {
    expect(canStart(student, adviser)).toBe(true);
    expect(canStart(student, admin)).toBe(false);
    expect(canStart(student, otherTeacher)).toBe(false);
    expect(canStart(student, classmate)).toBe(false);
  });

  it('lets staff start with anyone they may pair with', () => {
    expect(canStart(admin, otherStudent)).toBe(true);
    expect(canStart(adviser, student)).toBe(true);
    expect(canStart(adviser, otherStudent)).toBe(false);
    expect(canStart(adviser, admin)).toBe(true);
  });
});

describe('canRead and canSend', () => {
  const direct = { kind: 'direct' as const, classId: null, memberIds: ['t1', 's1'] };
  const classGroup = { kind: 'class' as const, classId: 'c1', memberIds: [] };
  const staffGroup = { kind: 'staff' as const, classId: null, memberIds: [] };

  it('one-to-one: only its two people', () => {
    expect(canRead(adviser, direct)).toBe(true);
    expect(canRead(student, direct)).toBe(true);
    expect(canRead(admin, direct)).toBe(false);
    expect(canRead(classmate, direct)).toBe(false);
  });

  it('class group: the class and its adviser, not admins or other classes', () => {
    expect(canRead(student, classGroup)).toBe(true);
    expect(canRead(adviser, classGroup)).toBe(true);
    expect(canRead(otherStudent, classGroup)).toBe(false);
    expect(canRead(otherTeacher, classGroup)).toBe(false);
    expect(canRead(admin, classGroup)).toBe(false);
  });

  it('staff group: staff only', () => {
    expect(canRead(admin, staffGroup)).toBe(true);
    expect(canRead(noClassTeacher, staffGroup)).toBe(true);
    expect(canRead(student, staffGroup)).toBe(false);
  });

  it('turns a one-to-one read-only when the pair stops being valid', () => {
    expect(canSend(adviser, direct, student)).toBe(true);
    const moved = { ...student, classId: 'c2' };
    expect(canSend(adviser, direct, moved)).toBe(false);
    expect(canRead(adviser, direct)).toBe(true);
    expect(canSend(adviser, direct, null)).toBe(false);
  });

  it('groups: anyone who may read may write', () => {
    expect(canSend(student, classGroup, null)).toBe(true);
    expect(canSend(otherStudent, classGroup, null)).toBe(false);
  });
});

describe('canReview', () => {
  it('admins only, and only reported chats', () => {
    expect(canReview(admin, true)).toBe(true);
    expect(canReview(admin, false)).toBe(false);
    expect(canReview(adviser, true)).toBe(false);
    expect(canReview(student, true)).toBe(false);
  });
});

describe('replyAllowed', () => {
  it("a student replies to their adviser's or an admin's announcement", () => {
    expect(replyAllowed(student, adviser)).toBe(true);
    expect(replyAllowed(student, admin)).toBe(true);
  });

  it('not to a teacher who no longer advises them, and staff never reply this way', () => {
    expect(replyAllowed(student, otherTeacher)).toBe(false);
    expect(replyAllowed(adviser, admin)).toBe(false);
  });
});

describe('quiet hours', () => {
  it('pushes from 6:00 to 20:59 Manila only', () => {
    // 05:59 Manila = 21:59 UTC the day before.
    expect(pushAllowedAt(new Date('2026-11-24T21:59:00Z'))).toBe(false);
    expect(pushAllowedAt(new Date('2026-11-24T22:00:00Z'))).toBe(true);
    // 20:59 and 21:00 Manila.
    expect(pushAllowedAt(new Date('2026-11-25T12:59:00Z'))).toBe(true);
    expect(pushAllowedAt(new Date('2026-11-25T13:00:00Z'))).toBe(false);
  });

  it('the digest covers last night 21:00 to this morning 06:00 Manila', () => {
    // 06:05 Manila on Nov 25.
    const window = lastQuietWindow(new Date('2026-11-24T22:05:00Z'));
    expect(window.start.toISOString()).toBe('2026-11-24T13:00:00.000Z');
    expect(window.end.toISOString()).toBe('2026-11-24T22:00:00.000Z');
  });

  it('before 06:00 Manila it means the previous night', () => {
    const window = lastQuietWindow(new Date('2026-11-24T20:00:00Z'));
    expect(window.end.toISOString()).toBe('2026-11-23T22:00:00.000Z');
  });
});

describe('unreadCount', () => {
  const messages = [
    { senderId: 's1', createdAt: '2026-11-25T01:00:00Z' },
    { senderId: 't1', createdAt: '2026-11-25T01:05:00Z' },
    { senderId: 's1', createdAt: '2026-11-25T01:10:00Z' },
  ];

  it("counts others' messages after the last read", () => {
    expect(unreadCount(messages, 't1', null)).toBe(2);
    expect(unreadCount(messages, 't1', '2026-11-25T01:05:00Z')).toBe(1);
    expect(unreadCount(messages, 's1', null)).toBe(1);
  });
});

describe('message text', () => {
  it('trims and limits to 1000 characters', () => {
    expect(MessageInput.parse({ text: '  hi  ' }).text).toBe('hi');
    expect(MessageInput.safeParse({ text: '   ' }).success).toBe(false);
    expect(MessageInput.safeParse({ text: 'x'.repeat(1001) }).success).toBe(false);
  });

  it('push titles name the sender, never the text', () => {
    expect(messagePushTitle('direct', 'Ms. Cruz', null)).toBe('New message from Ms. Cruz');
    expect(messagePushTitle('class', 'Ana', '7-Rizal')).toBe('7-Rizal: new message from Ana');
  });
});
