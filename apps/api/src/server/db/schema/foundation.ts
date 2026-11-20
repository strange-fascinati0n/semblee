import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { user } from './auth';
import { schoolRef } from './school';

const stamp = (name: string) => timestamp(name, { withTimezone: true });

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: text('actor_id')
      .notNull()
      .references(() => user.id),
    action: text('action').notNull(),
    subjectId: text('subject_id').notNull(),
    createdAt: stamp('created_at').notNull().defaultNow(),
    schoolId: schoolRef(),
  },
  (t) => [index('audit_subject_idx').on(t.subjectId)],
);

export const device = pgTable(
  'device',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id),
    expoPushToken: text('expo_push_token').notNull().unique(),
    notificationsAllowed: boolean('notifications_allowed').notNull().default(false),
    platform: text('platform').notNull(),
    appVersion: text('app_version').notNull(),
    lastSeenAt: stamp('last_seen_at').notNull().defaultNow(),
    createdAt: stamp('created_at').notNull().defaultNow(),
  },
  (t) => [index('device_user_idx').on(t.userId)],
);

export const pushDelivery = pgTable(
  'push_delivery',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    /** The alert, ring, announcement or other record this push is about. */
    refId: text('ref_id'),
    deviceId: uuid('device_id')
      .notNull()
      .references(() => device.id),
    sentAt: stamp('sent_at').notNull().defaultNow(),
    ticketId: text('ticket_id'),
    ticketStatus: text('ticket_status'),
    receiptStatus: text('receipt_status'),
    deviceReceivedAt: stamp('device_received_at'),
    openedAt: stamp('opened_at'),
  },
  (t) => [
    index('push_ref_idx').on(t.refId),
    index('push_receipt_idx').on(t.receiptStatus, t.sentAt),
  ],
);

/** One row per school. */
export const setting = pgTable(
  'setting',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity({ startWith: 2 }),
    checkinIntervalMinutes: integer('checkin_interval_minutes').notNull().default(5),
    updatedAt: stamp('updated_at').notNull().defaultNow(),
    schoolId: schoolRef(),
  },
  (t) => [uniqueIndex('setting_school_uq').on(t.schoolId)],
);
