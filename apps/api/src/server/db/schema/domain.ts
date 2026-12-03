import type {
  CloseReason,
  DrillSnapshot,
  FloorPlan,
  HazardStatus,
  HazardType,
} from '@semblee/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { user } from './auth';
import { schoolRef } from './school';

const stamp = (name: string) => timestamp(name, { withTimezone: true });
const created = () => stamp('created_at').notNull().defaultNow();
const userRef = (name: string) => text(name).references(() => user.id);

export const schoolClass = pgTable(
  'class',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    grade: integer('grade').notNull(),
    section: text('section').notNull(),
    adviserId: userRef('adviser_id'),
    homeRoomId: text('home_room_id'),
    archivedAt: stamp('archived_at'),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('class_school_idx').on(t.schoolId),
    uniqueIndex('class_adviser_uq')
      .on(t.adviserId)
      .where(sql`archived_at is null`),
    uniqueIndex('class_name_uq')
      .on(t.schoolId, t.grade, t.section)
      .where(sql`archived_at is null`),
  ],
);

export const studentProfile = pgTable(
  'student_profile',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id),
    classId: uuid('class_id')
      .notNull()
      .references(() => schoolClass.id),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    createdAt: created(),
  },
  (t) => [index('student_class_idx').on(t.classId)],
);

export const emergencyContact = pgTable('emergency_contact', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id),
  contactName: text('contact_name').notNull(),
  contactPhone: text('contact_phone').notNull(),
  relationship: text('relationship').notNull(),
  medicalNotes: text('medical_notes'),
  updatedAt: stamp('updated_at').notNull().defaultNow(),
});

export const floorPlanVersion = pgTable(
  'floor_plan_version',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    number: integer('number').notNull(),
    status: text('status').notNull().$type<'draft' | 'published' | 'archived'>(),
    json: jsonb('json').notNull().$type<FloorPlan>(),
    publishedAt: stamp('published_at'),
    publishedBy: userRef('published_by'),
    createdAt: created(),
    updatedAt: stamp('updated_at').notNull().defaultNow(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('plan_school_idx').on(t.schoolId),
    uniqueIndex('one_draft_uq')
      .on(t.schoolId, t.status)
      .where(sql`status = 'draft'`),
    uniqueIndex('one_published_uq')
      .on(t.schoolId, t.status)
      .where(sql`status = 'published'`),
  ],
);

/** One row per school: who is editing that school's plan. */
export const planEditLock = pgTable(
  'plan_edit_lock',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity({ startWith: 2 }),
    adminId: userRef('admin_id').notNull(),
    heartbeatAt: stamp('heartbeat_at').notNull().defaultNow(),
    schoolId: schoolRef(),
  },
  (t) => [uniqueIndex('plan_lock_school_uq').on(t.schoolId)],
);

export const pin = pgTable(
  'pin',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull().$type<'hazard' | 'safe_zone' | 'exit' | 'assembly' | 'meetup'>(),
    label: text('label').notNull(),
    buildingId: text('building_id').notNull(),
    levelId: text('level_id').notNull(),
    x: doublePrecision('x').notNull(),
    y: doublePrecision('y').notNull(),
    classId: uuid('class_id').references(() => schoolClass.id),
    archivedAt: stamp('archived_at'),
    createdBy: userRef('created_by').notNull(),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('pin_school_idx').on(t.schoolId),
    uniqueIndex('class_meetup_uq')
      .on(t.classId)
      .where(sql`kind = 'meetup' and archived_at is null`),
  ],
);

export const meetupRequest = pgTable(
  'meetup_request',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    teacherId: userRef('teacher_id').notNull(),
    classId: uuid('class_id')
      .notNull()
      .references(() => schoolClass.id),
    buildingId: text('building_id').notNull(),
    levelId: text('level_id').notNull(),
    x: doublePrecision('x').notNull(),
    y: doublePrecision('y').notNull(),
    note: text('note'),
    status: text('status')
      .notNull()
      .default('pending')
      .$type<'pending' | 'approved' | 'rejected'>(),
    reviewedBy: userRef('reviewed_by'),
    reviewNote: text('review_note'),
    reviewedAt: stamp('reviewed_at'),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [index('meetup_status_idx').on(t.status), index('meetup_school_idx').on(t.schoolId)],
);

export const hotline = pgTable(
  'hotline',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    number: text('number').notNull(),
    description: text('description'),
    sortOrder: integer('sort_order').notNull().default(0),
    archivedAt: stamp('archived_at'),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [index('hotline_school_idx').on(t.schoolId)],
);

export const alert = pgTable(
  'alert',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    type: text('type').notNull().$type<'fire' | 'earthquake' | 'medical' | 'other'>(),
    severity: text('severity').notNull().$type<'advisory' | 'serious' | 'critical'>(),
    message: text('message').notNull(),
    targetBuildingId: text('target_building_id'),
    state: text('state').notNull().default('active').$type<'active' | 'ended' | 'cancelled'>(),
    startedBy: userRef('started_by').notNull(),
    startedAt: stamp('started_at').notNull().defaultNow(),
    endedAt: stamp('ended_at'),
    endedBy: userRef('ended_by'),
    endNote: text('end_note'),
    schoolId: schoolRef(),
  },
  (t) => [
    index('alert_school_idx').on(t.schoolId),
    uniqueIndex('one_active_alert_uq')
      .on(t.schoolId)
      .where(sql`state = 'active'`),
  ],
);

export const alertUpdate = pgTable(
  'alert_update',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    alertId: uuid('alert_id')
      .notNull()
      .references(() => alert.id),
    message: text('message').notNull(),
    severity: text('severity').notNull().$type<'advisory' | 'serious' | 'critical'>(),
    createdAt: created(),
  },
  (t) => [index('alert_update_alert_idx').on(t.alertId)],
);

export const studentLocation = pgTable(
  'student_location',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    alertId: uuid('alert_id').references(() => alert.id),
    buildingId: text('building_id').notNull(),
    levelId: text('level_id').notNull(),
    x: doublePrecision('x').notNull(),
    y: doublePrecision('y').notNull(),
    roomId: text('room_id'),
    sharedAt: stamp('shared_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('location_alert_uq')
      .on(t.userId, t.alertId)
      .where(sql`alert_id is not null`),
    uniqueIndex('location_manual_uq')
      .on(t.userId)
      .where(sql`alert_id is null`),
  ],
);

export const attendance = pgTable(
  'attendance',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: userRef('student_id').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    status: text('status').notNull().$type<'present' | 'absent'>(),
    markedBy: userRef('marked_by').notNull(),
    markedAt: stamp('marked_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('attendance_day_uq').on(t.studentId, t.date)],
);

export const statusReport = pgTable(
  'status_report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    alertId: uuid('alert_id')
      .notNull()
      .references(() => alert.id),
    userId: userRef('user_id').notNull(),
    status: text('status').notNull().$type<'safe' | 'needs_help'>(),
    source: text('source').notNull().$type<'self' | 'teacher' | 'admin'>(),
    note: text('note'),
    createdAt: created(),
    deviceTime: stamp('device_time'),
    lateSync: boolean('late_sync').notNull().default(false),
  },
  (t) => [index('report_alert_user_idx').on(t.alertId, t.userId, t.createdAt)],
);

export const missingFlag = pgTable(
  'missing_flag',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    alertId: uuid('alert_id')
      .notNull()
      .references(() => alert.id),
    studentId: userRef('student_id').notNull(),
    flaggedBy: userRef('flagged_by').notNull(),
    flaggedAt: stamp('flagged_at').notNull().defaultNow(),
    foundAt: stamp('found_at'),
    foundBy: userRef('found_by'),
    foundNote: text('found_note'),
  },
  (t) => [
    index('missing_alert_idx').on(t.alertId),
    uniqueIndex('missing_open_uq')
      .on(t.alertId, t.studentId)
      .where(sql`found_at is null`),
  ],
);

export const ringCommand = pgTable(
  'ring_command',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: userRef('student_id').notNull(),
    sentBy: userRef('sent_by').notNull(),
    sentAt: stamp('sent_at').notNull().defaultNow(),
    dismissedAt: stamp('dismissed_at'),
    expiresAt: stamp('expires_at').notNull(),
  },
  (t) => [index('ring_student_idx').on(t.studentId, t.sentAt)],
);

export const drill = pgTable(
  'drill',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    scope: text('scope').notNull().$type<'school' | 'class'>(),
    classId: uuid('class_id').references(() => schoolClass.id),
    state: text('state')
      .notNull()
      .default('active')
      .$type<'active' | 'complete' | 'ended' | 'interrupted' | 'merged'>(),
    startedBy: userRef('started_by').notNull(),
    startedAt: stamp('started_at').notNull().defaultNow(),
    endedAt: stamp('ended_at'),
    endedBy: userRef('ended_by'),
    mergedInto: uuid('merged_into'),
    interruptedByAlertId: uuid('interrupted_by_alert_id').references(() => alert.id),
    expectedCount: integer('expected_count'),
    confirmedCount: integer('confirmed_count'),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('drill_school_idx').on(t.schoolId),
    uniqueIndex('one_active_school_drill_uq')
      .on(t.schoolId)
      .where(sql`state = 'active' and scope = 'school'`),
    uniqueIndex('one_active_class_drill_uq')
      .on(t.classId)
      .where(sql`state = 'active' and class_id is not null`),
  ],
);

export const drillArrival = pgTable(
  'drill_arrival',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    drillId: uuid('drill_id')
      .notNull()
      .references(() => drill.id),
    studentId: userRef('student_id').notNull(),
    reachedAt: stamp('reached_at').notNull(),
    reportedBy: userRef('reported_by').notNull(),
    confirmedBy: userRef('confirmed_by'),
    confirmedAt: stamp('confirmed_at'),
    lateSync: boolean('late_sync').notNull().default(false),
    createdAt: created(),
  },
  (t) => [uniqueIndex('drill_arrival_uq').on(t.drillId, t.studentId)],
);

export const drillRoom = pgTable(
  'drill_room',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    drillId: uuid('drill_id')
      .notNull()
      .references(() => drill.id),
    levelId: text('level_id').notNull(),
    roomId: text('room_id').notNull(),
    clearedBy: userRef('cleared_by').notNull(),
    clearedAt: stamp('cleared_at').notNull().defaultNow(),
    archivedAt: stamp('archived_at'),
    createdAt: created(),
  },
  (t) => [uniqueIndex('drill_room_uq').on(t.drillId, t.levelId, t.roomId)],
);

/** A drill's roster and arrivals, frozen when it ends so later changes never alter its report. */
export const drillReport = pgTable('drill_report', {
  id: uuid('id').primaryKey().defaultRandom(),
  drillId: uuid('drill_id')
    .notNull()
    .unique()
    .references(() => drill.id),
  snapshot: jsonb('snapshot').notNull().$type<DrillSnapshot>(),
  createdAt: created(),
});

export const announcement = pgTable(
  'announcement',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    classId: uuid('class_id')
      .notNull()
      .references(() => schoolClass.id),
    senderId: userRef('sender_id').notNull(),
    text: text('text').notNull(),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('announcement_class_idx').on(t.classId, t.createdAt),
    index('announcement_school_idx').on(t.schoolId),
  ],
);

/** A hazard someone reported to the health office. Never deleted; reviewed by admins. */
export const hazardReport = pgTable(
  'hazard_report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterId: userRef('reporter_id').notNull(),
    /** The reporter's class when filed (a student's class, or an adviser's advisory class). */
    classId: uuid('class_id').references(() => schoolClass.id),
    type: text('type').notNull().$type<HazardType>(),
    buildingId: text('building_id'),
    levelId: text('level_id'),
    where: text('where').notNull(),
    note: text('note'),
    status: text('status').notNull().default('new').$type<HazardStatus>(),
    closeReason: text('close_reason').$type<CloseReason>(),
    reviewNote: text('review_note'),
    seenAt: stamp('seen_at'),
    seenBy: userRef('seen_by'),
    reviewedAt: stamp('reviewed_at'),
    reviewedBy: userRef('reviewed_by'),
    alertId: uuid('alert_id').references(() => alert.id),
    createdAt: created(),
    schoolId: schoolRef(),
  },
  (t) => [
    index('hazard_school_status_idx').on(t.schoolId, t.status, t.createdAt),
    index('hazard_reporter_idx').on(t.reporterId, t.createdAt),
    index('hazard_alert_idx').on(t.alertId),
  ],
);
