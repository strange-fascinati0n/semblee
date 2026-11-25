import {
  canRead,
  canSend,
  classDisplayName,
  MESSAGE_PUSH_BODY,
  MESSAGE_RATE_LIMIT,
  messagePushTitle,
  pushAllowedAt,
  type ChatActor,
  type ChatPerson,
  type ConversationItem,
  type ConversationKind,
  type ConversationRef,
  type MessageItem,
  type Role,
} from '@semblee/shared';
import { and, asc, count, desc, eq, gt, inArray, isNull, ne, or } from 'drizzle-orm';
import { db } from '@/server/db';
import {
  announcement,
  chatReport,
  conversation,
  conversationMember,
  conversationRead,
  message,
  schoolClass,
  studentProfile,
  user,
} from '@/server/db/schema';
import { HttpError, notFound } from '@/server/http';
import { sendPush } from '@/server/push';

export type Viewer = ChatActor & { schoolId: string; displayName: string };
type ConversationRow = typeof conversation.$inferSelect;

const PAGE = 100;

/** A user of this school as chat sees them; null for another school's or an archived user. */
export async function loadPerson(
  userId: string,
  schoolId: string,
): Promise<(ChatActor & { name: string; className: string | null }) | null> {
  const [row] = await db
    .select({ id: user.id, role: user.role, name: user.displayName })
    .from(user)
    .where(and(eq(user.id, userId), eq(user.schoolId, schoolId), isNull(user.archivedAt)));
  if (!row) return null;
  const role = row.role as Role;
  let classId: string | null = null;
  let className: string | null = null;
  if (role === 'student') {
    const [profile] = await db
      .select({ classId: schoolClass.id, grade: schoolClass.grade, section: schoolClass.section })
      .from(studentProfile)
      .innerJoin(schoolClass, eq(schoolClass.id, studentProfile.classId))
      .where(eq(studentProfile.userId, userId));
    classId = profile?.classId ?? null;
    className = profile ? classDisplayName(profile.grade, profile.section) : null;
  } else if (role === 'teacher') {
    const [advised] = await db
      .select({ id: schoolClass.id, grade: schoolClass.grade, section: schoolClass.section })
      .from(schoolClass)
      .where(and(eq(schoolClass.adviserId, userId), isNull(schoolClass.archivedAt)));
    classId = advised?.id ?? null;
    className = advised ? classDisplayName(advised.grade, advised.section) : null;
  }
  return { id: row.id, role, classId, name: row.name, className };
}

function personDetail(person: { role: Role; className: string | null }): string {
  if (person.role === 'student') return person.className ?? 'Student';
  if (person.role === 'admin') return 'Admin';
  return person.className ? `Adviser · ${person.className}` : 'Teacher';
}

/** The class group, made the first time anyone opens it. */
async function classConversation(schoolId: string, classId: string): Promise<ConversationRow> {
  const [found] = await db.select().from(conversation).where(eq(conversation.classId, classId));
  if (found) return found;
  await db.insert(conversation).values({ kind: 'class', classId, schoolId }).onConflictDoNothing();
  const [made] = await db.select().from(conversation).where(eq(conversation.classId, classId));
  return made!;
}

/** The school's one staff group; the oldest wins if two were ever made at once. */
async function staffConversation(schoolId: string): Promise<ConversationRow> {
  const find = () =>
    db
      .select()
      .from(conversation)
      .where(and(eq(conversation.schoolId, schoolId), eq(conversation.kind, 'staff')))
      .orderBy(asc(conversation.createdAt))
      .limit(1);
  const [found] = await find();
  if (found) return found;
  await db.insert(conversation).values({ kind: 'staff', schoolId });
  const [made] = await find();
  return made!;
}

async function directMembers(conversationIds: string[]) {
  if (conversationIds.length === 0) return new Map<string, string[]>();
  const rows = await db
    .select({
      conversationId: conversationMember.conversationId,
      userId: conversationMember.userId,
    })
    .from(conversationMember)
    .where(inArray(conversationMember.conversationId, conversationIds));
  const map = new Map<string, string[]>();
  for (const row of rows)
    map.set(row.conversationId, [...(map.get(row.conversationId) ?? []), row.userId]);
  return map;
}

/** Every chat this viewer may read: their one-to-ones, their class group, the staff group. */
async function readableConversations(viewer: Viewer): Promise<ConversationRow[]> {
  const direct = await db
    .select({ row: conversation })
    .from(conversationMember)
    .innerJoin(conversation, eq(conversation.id, conversationMember.conversationId))
    .where(
      and(
        eq(conversationMember.userId, viewer.id),
        eq(conversation.schoolId, viewer.schoolId),
        isNull(conversation.archivedAt),
      ),
    );
  const rows = direct.map((item) => item.row);
  if (viewer.role !== 'admin' && viewer.classId) {
    rows.push(await classConversation(viewer.schoolId, viewer.classId));
  }
  if (viewer.role !== 'student') rows.push(await staffConversation(viewer.schoolId));
  return rows;
}

function refOf(row: ConversationRow, members: Map<string, string[]>): ConversationRef {
  return { kind: row.kind, classId: row.classId, memberIds: members.get(row.id) ?? [] };
}

/** A chat by id, if this viewer may read it; anything else answers as not found. */
export async function loadReadable(viewer: Viewer, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const [row] = await db
    .select()
    .from(conversation)
    .where(and(eq(conversation.id, id), eq(conversation.schoolId, viewer.schoolId)));
  if (!row || row.archivedAt) throw notFound();
  const members = await directMembers(row.kind === 'direct' ? [row.id] : []);
  const ref = refOf(row, members);
  if (!canRead(viewer, ref)) throw notFound();
  const otherId = ref.memberIds.find((memberId) => memberId !== viewer.id) ?? null;
  const other = otherId ? await loadPerson(otherId, viewer.schoolId) : null;
  return { row, ref, other };
}

async function unreadByConversation(viewerId: string, ids: string[]) {
  if (ids.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ conversationId: message.conversationId, total: count() })
    .from(message)
    .leftJoin(
      conversationRead,
      and(
        eq(conversationRead.conversationId, message.conversationId),
        eq(conversationRead.userId, viewerId),
      ),
    )
    .where(
      and(
        inArray(message.conversationId, ids),
        ne(message.senderId, viewerId),
        or(isNull(conversationRead.lastReadAt), gt(message.createdAt, conversationRead.lastReadAt)),
      ),
    )
    .groupBy(message.conversationId);
  return new Map(rows.map((row) => [row.conversationId, Number(row.total)]));
}

/** Unread messages across every chat the viewer may read, for the badges in /api/me/live. */
export async function unreadTotal(viewer: Viewer): Promise<number> {
  const rows = await readableConversations(viewer);
  const counts = await unreadByConversation(
    viewer.id,
    rows.map((row) => row.id),
  );
  return [...counts.values()].reduce((sum, value) => sum + value, 0);
}

async function className(classId: string | null): Promise<string | null> {
  if (!classId) return null;
  const [row] = await db.select().from(schoolClass).where(eq(schoolClass.id, classId));
  return row ? classDisplayName(row.grade, row.section) : null;
}

async function describe(
  viewer: Viewer,
  row: ConversationRow,
  ref: ConversationRef,
  extra: { unread: number; last: ConversationItem['lastMessage'] },
): Promise<ConversationItem> {
  const base = {
    id: row.id,
    kind: row.kind as ConversationKind,
    unread: extra.unread,
    lastMessage: extra.last,
  };
  if (row.kind === 'staff') {
    return {
      ...base,
      title: 'Staff',
      subtitle: 'All teachers and admins',
      readOnly: false,
      includesStudent: false,
    };
  }
  if (row.kind === 'class') {
    return {
      ...base,
      title: `${(await className(row.classId)) ?? 'Class'} group`,
      subtitle: 'Your class and adviser',
      readOnly: false,
      includesStudent: true,
    };
  }
  const otherId = ref.memberIds.find((id) => id !== viewer.id);
  const other = otherId ? await loadPerson(otherId, viewer.schoolId) : null;
  return {
    ...base,
    title: other?.name ?? 'Former member',
    subtitle: other ? personDetail(other) : null,
    readOnly: !canSend(viewer, ref, other),
    includesStudent: viewer.role === 'student' || other?.role === 'student',
  };
}

async function lastMessages(ids: string[]) {
  if (ids.length === 0) return new Map<string, ConversationItem['lastMessage']>();
  const rows = await db
    .selectDistinctOn([message.conversationId], {
      conversationId: message.conversationId,
      text: message.text,
      createdAt: message.createdAt,
      senderName: user.displayName,
    })
    .from(message)
    .innerJoin(user, eq(user.id, message.senderId))
    .where(inArray(message.conversationId, ids))
    .orderBy(message.conversationId, desc(message.createdAt));
  return new Map(
    rows.map((row) => [
      row.conversationId,
      { text: row.text, senderName: row.senderName, createdAt: row.createdAt },
    ]),
  );
}

export async function listConversations(viewer: Viewer): Promise<ConversationItem[]> {
  const rows = await readableConversations(viewer);
  const ids = rows.map((row) => row.id);
  const [members, unread, last] = await Promise.all([
    directMembers(rows.filter((row) => row.kind === 'direct').map((row) => row.id)),
    unreadByConversation(viewer.id, ids),
    lastMessages(ids),
  ]);
  const items = await Promise.all(
    rows.map((row) =>
      describe(viewer, row, refOf(row, members), {
        unread: unread.get(row.id) ?? 0,
        last: last.get(row.id) ?? null,
      }),
    ),
  );
  return items.sort(
    (a, b) =>
      (b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0) -
      (a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0),
  );
}

/** The newest 100 messages, oldest first, with any quoted announcement. */
export async function loadMessages(
  conversationId: string,
  viewerId: string,
): Promise<MessageItem[]> {
  const rows = await db
    .select({
      item: message,
      senderName: user.displayName,
      quoteText: announcement.text,
      grade: schoolClass.grade,
      section: schoolClass.section,
    })
    .from(message)
    .innerJoin(user, eq(user.id, message.senderId))
    .leftJoin(announcement, eq(announcement.id, message.replyToAnnouncementId))
    .leftJoin(schoolClass, eq(schoolClass.id, announcement.classId))
    .where(eq(message.conversationId, conversationId))
    .orderBy(desc(message.createdAt))
    .limit(PAGE);
  return rows.reverse().map((row) => ({
    id: row.item.id,
    senderId: row.item.senderId,
    senderName: row.senderName,
    text: row.item.text,
    createdAt: row.item.createdAt,
    mine: row.item.senderId === viewerId,
    quote:
      row.item.replyToAnnouncementId && row.quoteText !== null
        ? {
            announcementId: row.item.replyToAnnouncementId,
            className:
              row.grade !== null && row.section !== null
                ? classDisplayName(row.grade, row.section)
                : '',
            text: row.quoteText,
          }
        : null,
  }));
}

export async function conversationItem(viewer: Viewer, id: string): Promise<ConversationItem> {
  const { row, ref } = await loadReadable(viewer, id);
  const [unread, last] = await Promise.all([
    unreadByConversation(viewer.id, [id]),
    lastMessages([id]),
  ]);
  return describe(viewer, row, ref, { unread: unread.get(id) ?? 0, last: last.get(id) ?? null });
}

export async function markRead(viewerId: string, conversationId: string) {
  const now = new Date();
  await db
    .insert(conversationRead)
    .values({ conversationId, userId: viewerId, lastReadAt: now })
    .onConflictDoUpdate({
      target: [conversationRead.conversationId, conversationRead.userId],
      set: { lastReadAt: now },
    });
}

/** Everyone who should hear about a new message, not counting the sender. */
export async function recipients(row: ConversationRow, ref: ConversationRef, senderId: string) {
  let ids: string[] = [];
  if (row.kind === 'direct') {
    ids = ref.memberIds;
  } else if (row.kind === 'class' && row.classId) {
    const [students, classRow] = await Promise.all([
      db
        .select({ id: studentProfile.userId })
        .from(studentProfile)
        .innerJoin(user, eq(user.id, studentProfile.userId))
        .where(and(eq(studentProfile.classId, row.classId), isNull(user.archivedAt))),
      db
        .select({ adviserId: schoolClass.adviserId })
        .from(schoolClass)
        .where(eq(schoolClass.id, row.classId)),
    ]);
    ids = [
      ...students.map((item) => item.id),
      ...(classRow[0]?.adviserId ? [classRow[0].adviserId] : []),
    ];
  } else if (row.kind === 'staff') {
    const staff = await db
      .select({ id: user.id })
      .from(user)
      .where(
        and(
          eq(user.schoolId, row.schoolId),
          inArray(user.role, ['teacher', 'admin']),
          isNull(user.archivedAt),
        ),
      );
    ids = staff.map((item) => item.id);
  }
  return ids.filter((id) => id !== senderId);
}

async function assertRate(senderId: string) {
  const since = new Date(Date.now() - 60_000);
  const [row] = await db
    .select({ total: count() })
    .from(message)
    .where(and(eq(message.senderId, senderId), gt(message.createdAt, since)));
  if (Number(row?.total ?? 0) >= MESSAGE_RATE_LIMIT) {
    throw new HttpError(429, 'rate_limited', 'You’re sending messages too fast. Wait a minute.');
  }
}

/** Saves a message, marks it read for the sender and pushes "new message" outside quiet hours. */
export async function sendMessage(
  viewer: Viewer,
  target: { row: ConversationRow; ref: ConversationRef; other: ChatActor | null },
  text: string,
  replyToAnnouncementId: string | null = null,
) {
  if (!canSend(viewer, target.ref, target.other)) {
    throw new HttpError(403, 'read_only', 'You can’t write in this chat anymore.');
  }
  await assertRate(viewer.id);
  const now = new Date();
  const [saved] = await db
    .insert(message)
    .values({
      conversationId: target.row.id,
      senderId: viewer.id,
      text,
      replyToAnnouncementId,
      schoolId: viewer.schoolId,
    })
    .returning();
  await Promise.all([
    db.update(conversation).set({ lastMessageAt: now }).where(eq(conversation.id, target.row.id)),
    markRead(viewer.id, target.row.id),
  ]);
  if (pushAllowedAt(now)) {
    const group =
      target.row.kind === 'class'
        ? `${(await className(target.row.classId)) ?? 'Class'} group`
        : target.row.kind === 'staff'
          ? 'Staff'
          : null;
    await sendPush({
      kind: 'message',
      refId: target.row.id,
      userIds: await recipients(target.row, target.ref, viewer.id),
      channelId: 'messages-v1',
      title: messagePushTitle(target.row.kind, viewer.displayName, group),
      body: MESSAGE_PUSH_BODY,
      data: { conversationId: target.row.id },
    }).catch(() => console.error('Message push failed'));
  }
  return saved!;
}

/** The one-to-one between two people, made on first use. */
export async function openDirect(schoolId: string, a: string, b: string): Promise<string> {
  const mine = db
    .select({ id: conversationMember.conversationId })
    .from(conversationMember)
    .where(eq(conversationMember.userId, a));
  const [existing] = await db
    .select({ id: conversation.id })
    .from(conversation)
    .innerJoin(conversationMember, eq(conversationMember.conversationId, conversation.id))
    .where(
      and(
        eq(conversation.schoolId, schoolId),
        eq(conversation.kind, 'direct'),
        isNull(conversation.archivedAt),
        eq(conversationMember.userId, b),
        inArray(conversation.id, mine),
      ),
    )
    .limit(1);
  if (existing) return existing.id;
  return db.transaction(async (tx) => {
    const [made] = await tx.insert(conversation).values({ kind: 'direct', schoolId }).returning();
    await tx.insert(conversationMember).values([
      { conversationId: made!.id, userId: a },
      { conversationId: made!.id, userId: b },
    ]);
    return made!.id;
  });
}

/** Who this viewer may start a one-to-one with, from their own school. */
export async function chatPeople(viewer: Viewer): Promise<ChatPerson[]> {
  const staffRows = await db
    .select({ id: user.id, name: user.displayName, role: user.role })
    .from(user)
    .where(
      and(
        eq(user.schoolId, viewer.schoolId),
        inArray(user.role, ['teacher', 'admin']),
        isNull(user.archivedAt),
      ),
    )
    .orderBy(user.displayName);
  const classes = await db
    .select()
    .from(schoolClass)
    .where(and(eq(schoolClass.schoolId, viewer.schoolId), isNull(schoolClass.archivedAt)));
  const advises = new Map(
    classes.filter((item) => item.adviserId).map((item) => [item.adviserId!, item]),
  );
  const staff: ChatPerson[] = staffRows
    .filter((row) => row.id !== viewer.id)
    .map((row) => {
      const advised = advises.get(row.id);
      const role = row.role as Role;
      return {
        id: row.id,
        name: row.name,
        role: role as ChatPerson['role'],
        detail: personDetail({
          role,
          className: advised ? classDisplayName(advised.grade, advised.section) : null,
        }),
      };
    });

  if (viewer.role === 'student') {
    const adviser = classes.find((item) => item.id === viewer.classId)?.adviserId;
    return staff.filter((person) => person.id === adviser);
  }

  const studentClassIds =
    viewer.role === 'admin'
      ? classes.map((item) => item.id)
      : viewer.classId
        ? [viewer.classId]
        : [];
  const students = studentClassIds.length
    ? await db
        .select({
          id: studentProfile.userId,
          firstName: studentProfile.firstName,
          lastName: studentProfile.lastName,
          classId: studentProfile.classId,
        })
        .from(studentProfile)
        .innerJoin(user, eq(user.id, studentProfile.userId))
        .where(and(inArray(studentProfile.classId, studentClassIds), isNull(user.archivedAt)))
        .orderBy(studentProfile.lastName, studentProfile.firstName)
    : [];
  const byId = new Map(classes.map((item) => [item.id, item]));
  return [
    ...staff,
    ...students.map((student) => {
      const item = byId.get(student.classId);
      return {
        id: student.id,
        name: `${student.lastName}, ${student.firstName}`,
        role: 'student' as const,
        detail: item ? classDisplayName(item.grade, item.section) : null,
      };
    }),
  ];
}

export async function isReported(conversationId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: chatReport.id })
    .from(chatReport)
    .where(eq(chatReport.conversationId, conversationId))
    .limit(1);
  return Boolean(row);
}

export async function titleFor(row: ConversationRow): Promise<string> {
  if (row.kind === 'staff') return 'Staff';
  if (row.kind === 'class') return `${(await className(row.classId)) ?? 'Class'} group`;
  const members = await db
    .select({ name: user.displayName })
    .from(conversationMember)
    .innerJoin(user, eq(user.id, conversationMember.userId))
    .where(eq(conversationMember.conversationId, row.id))
    .orderBy(user.displayName);
  return members.map((member) => member.name).join(' and ');
}
