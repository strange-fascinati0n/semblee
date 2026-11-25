import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { announcement, schoolClass } from './domain';
import { schoolRef } from './school';

const stamp = (name: string) => timestamp(name, { withTimezone: true });
const created = () => stamp('created_at').notNull().defaultNow();
const userRef = (name: string) => text(name).references(() => user.id);

/**
 * One chat. `direct` has two rows in conversation_member; a `class` group's people are that
 * class and its adviser, and the `staff` group's are the school's staff, worked out at read time.
 */
export const conversation = pgTable(
  'conversation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull().$type<'direct' | 'class' | 'staff'>(),
    classId: uuid('class_id').references(() => schoolClass.id),
    lastMessageAt: stamp('last_message_at'),
    createdAt: created(),
    archivedAt: stamp('archived_at'),
    schoolId: schoolRef(),
  },
  (t) => [
    index('conversation_school_idx').on(t.schoolId, t.kind),
    uniqueIndex('conversation_class_uq').on(t.classId),
  ],
);

export const conversationMember = pgTable(
  'conversation_member',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversation.id),
    userId: userRef('user_id').notNull(),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex('conversation_member_uq').on(t.conversationId, t.userId),
    index('conversation_member_user_idx').on(t.userId),
  ],
);

export const conversationRead = pgTable(
  'conversation_read',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversation.id),
    userId: userRef('user_id').notNull(),
    lastReadAt: stamp('last_read_at').notNull(),
    createdAt: created(),
  },
  (t) => [uniqueIndex('conversation_read_uq').on(t.conversationId, t.userId)],
);

/** Text only; never edited or deleted, so a report shows what was said. */
export const message = pgTable(
  'message',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversation.id),
    senderId: userRef('sender_id').notNull(),
    text: text('text').notNull(),
    replyToAnnouncementId: uuid('reply_to_announcement_id').references(() => announcement.id),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('message_conversation_idx').on(t.conversationId, t.createdAt),
    index('message_sender_idx').on(t.senderId, t.createdAt),
  ],
);

export const chatReport = pgTable(
  'chat_report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversation.id),
    reporterId: userRef('reporter_id').notNull(),
    reason: text('reason').notNull().$type<'inappropriate' | 'bullying' | 'unsafe' | 'other'>(),
    reviewedAt: stamp('reviewed_at'),
    reviewedBy: userRef('reviewed_by'),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('chat_report_school_idx').on(t.schoolId, t.reviewedAt),
    index('chat_report_conversation_idx').on(t.conversationId),
  ],
);
