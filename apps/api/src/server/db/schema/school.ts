import { DEFAULT_SCHOOL_ID } from '@semblee/shared';
import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const stamp = (name: string) => timestamp(name, { withTimezone: true });

export const school = pgTable('school', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  grades: integer('grades').array().notNull(),
  evacuationArea: text('evacuation_area').notNull().default('school grounds'),
  /** Stored only; times still show in Asia/Manila. */
  timezone: text('timezone').notNull().default('Asia/Manila'),
  archivedAt: stamp('archived_at'),
  createdAt: stamp('created_at').notNull().defaultNow(),
});

/**
 * Every record belongs to one school. The default is the first school, so rows written by an
 * older API deployment during a switch still land there.
 */
export const schoolRef = () =>
  uuid('school_id')
    .notNull()
    .default(DEFAULT_SCHOOL_ID)
    .references(() => school.id);
