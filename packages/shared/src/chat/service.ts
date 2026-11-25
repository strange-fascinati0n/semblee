import type { Role } from '../permissions';
import type { ConversationKind } from './schema';

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** No message pushes from 9 PM to 6 AM Manila; the morning digest covers that window. */
export const QUIET_START_HOUR = 21;
export const QUIET_END_HOUR = 6;
/** Messages a user may send per minute. */
export const MESSAGE_RATE_LIMIT = 30;

/** Class: a student's class, or the class a teacher advises. */
export type ChatActor = { id: string; role: Role; classId: string | null };

const isStaff = (person: ChatActor) => person.role !== 'student';

/**
 * Whether two people may have a one-to-one chat: staff with staff, an adviser with a student in
 * their class, an admin with any student. Never two students.
 */
export function canPair(a: ChatActor, b: ChatActor): boolean {
  if (a.id === b.id) return false;
  if (isStaff(a) && isStaff(b)) return true;
  if (!isStaff(a) && !isStaff(b)) return false;
  const [staff, student] = isStaff(a) ? [a, b] : [b, a];
  if (staff.role === 'admin') return true;
  return Boolean(staff.classId) && staff.classId === student.classId;
}

/**
 * Who may open a new one-to-one: any valid pair, except that a student starts one only with
 * their own adviser (an admin's chat with a student starts from the admin, or from a reply).
 */
export function canStart(actor: ChatActor, target: ChatActor): boolean {
  if (!canPair(actor, target)) return false;
  return actor.role !== 'student' || target.role === 'teacher';
}

export type ConversationRef = {
  kind: ConversationKind;
  classId: string | null;
  /** The two people in a one-to-one; empty for groups. */
  memberIds: string[];
};

/** Who may read a chat: its two people, the class and its adviser, or all staff. */
export function canRead(actor: ChatActor, conversation: ConversationRef): boolean {
  if (conversation.kind === 'direct') return conversation.memberIds.includes(actor.id);
  if (conversation.kind === 'staff') return isStaff(actor);
  if (actor.role === 'admin') return false;
  return Boolean(conversation.classId) && actor.classId === conversation.classId;
}

/**
 * Whether the actor may write. A one-to-one turns read-only when the pair stops being valid,
 * e.g. the student moved class or the adviser was reassigned.
 */
export function canSend(
  actor: ChatActor,
  conversation: ConversationRef,
  other: ChatActor | null,
): boolean {
  if (!canRead(actor, conversation)) return false;
  if (conversation.kind !== 'direct') return true;
  return other !== null && canPair(actor, other);
}

/** Admins read a chat they're not in only after someone reported it; each view is audited. */
export function canReview(actor: { role: Role }, reported: boolean): boolean {
  return actor.role === 'admin' && reported;
}

/** A student's reply to an announcement goes to whoever sent it, if they may still pair. */
export function replyAllowed(student: ChatActor, sender: ChatActor): boolean {
  return student.role === 'student' && canPair(student, sender);
}

function manilaHour(now: Date): number {
  return new Date(now.getTime() + MANILA_OFFSET_MS).getUTCHours();
}

/** Whether a message push may go out now (outside 9 PM–6 AM Manila). */
export function pushAllowedAt(now: Date): boolean {
  const hour = manilaHour(now);
  return hour >= QUIET_END_HOUR && hour < QUIET_START_HOUR;
}

/** The quiet window that ended at or before `now`: last night 9 PM to this morning 6 AM. */
export function lastQuietWindow(now: Date): { start: Date; end: Date } {
  const local = new Date(now.getTime() + MANILA_OFFSET_MS);
  const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  let end = day + QUIET_END_HOUR * HOUR_MS - MANILA_OFFSET_MS;
  if (end > now.getTime()) end -= 24 * HOUR_MS;
  const start = end - (24 - QUIET_START_HOUR + QUIET_END_HOUR) * HOUR_MS;
  return { start: new Date(start), end: new Date(end) };
}

/** Messages from others after the user last read the chat. */
export function unreadCount(
  messages: { senderId: string; createdAt: Date | string }[],
  userId: string,
  lastReadAt: Date | string | null,
): number {
  const since = lastReadAt ? new Date(lastReadAt).getTime() : -Infinity;
  return messages.filter(
    (message) => message.senderId !== userId && new Date(message.createdAt).getTime() > since,
  ).length;
}

/** Push text: who wrote, never what. */
export function messagePushTitle(
  kind: ConversationKind,
  senderName: string,
  groupName: string | null,
): string {
  if (kind === 'direct') return `New message from ${senderName}`;
  return `${groupName ?? 'Group'}: new message from ${senderName}`;
}

export const MESSAGE_PUSH_BODY = 'Open SEMBLEE to read it.';
export const DIGEST_PUSH_TITLE = 'You have new messages';
