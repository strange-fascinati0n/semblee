import { z } from 'zod';
import { ALERT_SEVERITIES, ALERT_TYPES } from './alerts/service';
import { FloorPlanSchema, PIN_KINDS } from './plan/schema';
import { SchoolView } from './schools/schema';
import { DISPLAY_STATUSES } from './status';

const date = z.coerce.date();
const nullableDate = date.nullable();

export const OkResponse = z.object({ ok: z.boolean() });

export const TimeResponse = z.object({ now: z.number() });

export const MeResponse = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  role: z.enum(['student', 'teacher', 'admin']),
  classId: z.string().nullable(),
  className: z.string().nullable(),
  mustChangePassword: z.boolean(),
  consentAccepted: z.boolean(),
  school: SchoolView,
});
export type Me = z.infer<typeof MeResponse>;

export const ClassItem = z.object({
  id: z.string(),
  name: z.string(),
  grade: z.number(),
  section: z.string(),
  adviserId: z.string().nullable(),
  adviserName: z.string().nullable(),
  studentCount: z.number(),
});
export type ClassItem = z.infer<typeof ClassItem>;
export const ClassListResponse = z.object({ classes: z.array(ClassItem) });

export const TeacherItem = z.object({
  id: z.string(),
  displayName: z.string(),
  username: z.string(),
  className: z.string().nullable(),
  active: z.boolean(),
});
export type TeacherItem = z.infer<typeof TeacherItem>;
export const TeacherListResponse = z.object({ teachers: z.array(TeacherItem) });

export const CreatedAccountResponse = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  temporaryPassword: z.string(),
});
export type CreatedAccount = z.infer<typeof CreatedAccountResponse>;

export const UsernameSuggestionResponse = z.object({ username: z.string() });

export const AlertView = z.object({
  id: z.string(),
  type: z.enum(ALERT_TYPES),
  severity: z.enum(ALERT_SEVERITIES),
  message: z.string(),
  targetBuildingName: z.string().nullable(),
  state: z.enum(['active', 'ended', 'cancelled']),
  startedAt: date,
  endedAt: nullableDate,
  endNote: z.string().nullable(),
  updatedAt: nullableDate,
});
export type AlertView = z.infer<typeof AlertView>;

const Counts = z.object({
  missing: z.number(),
  needs_help: z.number(),
  overdue: z.number(),
  safe: z.number(),
  unknown: z.number(),
  absent: z.number(),
});
const Calm = z.object({ present: z.number(), absent: z.number(), unmarked: z.number() });

export const SummaryClass = z.object({
  id: z.string(),
  name: z.string(),
  adviserName: z.string().nullable(),
  studentCount: z.number(),
  alert: Counts.nullable(),
  calm: Calm,
});
export type SummaryClass = z.infer<typeof SummaryClass>;

export const SummaryResponse = z.object({
  alert: AlertView.nullable(),
  classes: z.array(SummaryClass),
  total: z.object({ alert: Counts.nullable(), calm: Calm }),
  staff: Counts.nullable(),
});
export type Summary = z.infer<typeof SummaryResponse>;

export const StatusChip = z.enum([...DISPLAY_STATUSES, 'present', 'unmarked']);
export type StatusChip = z.infer<typeof StatusChip>;

export const SummaryClassDetail = z.object({
  id: z.string(),
  name: z.string(),
  students: z.array(z.object({ id: z.string(), name: z.string(), status: StatusChip })),
});

export const RosterStudent = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  username: z.string(),
  status: StatusChip,
  note: z.string().nullable(),
  attendance: z.enum(['present', 'absent']).nullable(),
  ringText: z.string().nullable(),
  alertsOff: z.boolean(),
});
export type RosterStudent = z.infer<typeof RosterStudent>;

export const RosterResponse = z.object({
  classId: z.string(),
  className: z.string(),
  alertId: z.string().nullable(),
  students: z.array(RosterStudent),
});
export type Roster = z.infer<typeof RosterResponse>;

export const StudentDetailResponse = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string(),
  status: StatusChip,
  note: z.string().nullable(),
  canFlagMissing: z.boolean(),
  openMissing: z.boolean(),
  active: z.boolean(),
  ringText: z.string().nullable(),
  alertsOff: z.boolean(),
  history: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      at: date,
    }),
  ),
  location: z
    .object({
      roomName: z.string().nullable(),
      levelName: z.string().nullable(),
      sharedAt: date,
      buildingId: z.string(),
      levelId: z.string(),
      x: z.number(),
      y: z.number(),
    })
    .nullable(),
  contact: z
    .object({
      contactName: z.string(),
      contactPhone: z.string(),
      relationship: z.string(),
      medicalNotes: z.string().nullable(),
    })
    .nullable(),
});
export type StudentDetail = z.infer<typeof StudentDetailResponse>;

export const AttendanceDayResponse = z.object({
  date: z.string(),
  students: z.array(
    z.object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      status: z.enum(['present', 'absent']).nullable(),
    }),
  ),
});
export type AttendanceDay = z.infer<typeof AttendanceDayResponse>;

export const HotlineItem = z.object({
  id: z.string(),
  name: z.string(),
  number: z.string(),
  description: z.string().nullable(),
  sortOrder: z.number(),
});
export type HotlineItem = z.infer<typeof HotlineItem>;
export const HotlineListResponse = z.object({ hotlines: z.array(HotlineItem) });

export const SettingsResponse = z.object({
  checkinIntervalMinutes: z.number(),
  evacuationArea: z.string(),
});

export const ContactResponse = z.object({
  contactName: z.string(),
  contactPhone: z.string(),
  relationship: z.string(),
  medicalNotes: z.string().nullable(),
});
export const MaybeContactResponse = z.object({ contact: ContactResponse.nullable() });

export const AlertStats = z.object({
  alert: AlertView,
  sent: z.number(),
  received: z.number(),
  counts: Counts,
});
export type AlertStats = z.infer<typeof AlertStats>;
export const AlertHistoryResponse = z.object({ alerts: z.array(AlertView) });
export const AlertCreatedResponse = z.object({
  alert: AlertView,
  /** Only when sent from a hazard report: false if another admin handled it first. */
  hazardLinked: z.boolean().optional(),
});

export const RingView = z.object({
  id: z.string(),
  sentAt: date,
  expiresAt: date,
  dismissedAt: nullableDate,
});
export type RingView = z.infer<typeof RingView>;

export const PinItem = z.object({
  id: z.string(),
  kind: z.enum(PIN_KINDS),
  label: z.string(),
  buildingId: z.string(),
  levelId: z.string(),
  x: z.number(),
  y: z.number(),
  classId: z.string().nullable(),
});
export type PinItem = z.infer<typeof PinItem>;

export const MeetupRequestItem = z.object({
  id: z.string(),
  teacherName: z.string(),
  classId: z.string(),
  className: z.string(),
  buildingId: z.string(),
  levelId: z.string(),
  x: z.number(),
  y: z.number(),
  note: z.string().nullable(),
  status: z.enum(['pending', 'approved', 'rejected']),
  reviewNote: z.string().nullable(),
  createdAt: date,
});
export type MeetupRequestItem = z.infer<typeof MeetupRequestItem>;
export const MeetupListResponse = z.object({ requests: z.array(MeetupRequestItem) });

export const StudentPin = z.object({
  id: z.string(),
  name: z.string(),
  buildingId: z.string(),
  levelId: z.string(),
  x: z.number(),
  y: z.number(),
});
export type StudentPin = z.infer<typeof StudentPin>;

export const MyLocation = z.object({
  buildingId: z.string(),
  levelId: z.string(),
  x: z.number(),
  y: z.number(),
  roomId: z.string().nullable(),
  roomName: z.string().nullable(),
  sharedAt: date,
});
export type MyLocation = z.infer<typeof MyLocation>;

export const MapResponse = z.object({
  plan: FloorPlanSchema.nullable(),
  version: z.number().nullable(),
  pins: z.array(PinItem),
  pendingRequests: z.array(MeetupRequestItem),
  myLocation: MyLocation.nullable(),
  studentPins: z.array(StudentPin),
  backgrounds: z.record(z.string(), z.string()),
});
export type MapData = z.infer<typeof MapResponse>;

export const DraftResponse = z.object({
  plan: FloorPlanSchema,
  version: z.number(),
  updatedAt: date,
  backgrounds: z.record(z.string(), z.string()),
  lock: z.object({
    heldByMe: z.boolean(),
    holderName: z.string().nullable(),
    canTakeOver: z.boolean(),
  }),
});
export type DraftData = z.infer<typeof DraftResponse>;

export const LockResponse = DraftResponse.shape.lock;

export const PlanVersionItem = z.object({
  id: z.string(),
  number: z.number(),
  status: z.enum(['draft', 'published', 'archived']),
  publishedAt: nullableDate,
  publishedByName: z.string().nullable(),
});
export const PlanVersionsResponse = z.object({ versions: z.array(PlanVersionItem) });

export const UploadUrlResponse = z.object({ url: z.string(), key: z.string() });

export const AnnouncementItem = z.object({
  id: z.string(),
  classId: z.string(),
  className: z.string(),
  senderName: z.string(),
  text: z.string(),
  createdAt: date,
});
export type AnnouncementItem = z.infer<typeof AnnouncementItem>;
export const AnnouncementListResponse = z.object({ announcements: z.array(AnnouncementItem) });

const DrillStateSchema = z.enum(['active', 'complete', 'ended', 'interrupted', 'merged']);

export const DrillProgressView = z.object({
  expected: z.number(),
  reached: z.number(),
  confirmed: z.number(),
});

export const DrillView = z.object({
  id: z.string(),
  scope: z.enum(['school', 'class']),
  className: z.string().nullable(),
  state: DrillStateSchema,
  startedAt: date,
  endedAt: nullableDate,
  canEnd: z.boolean(),
  progress: DrillProgressView,
  classes: z.array(DrillProgressView.extend({ id: z.string(), name: z.string() })),
  students: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      classId: z.string(),
      state: z.enum(['waiting', 'reached', 'confirmed']),
      reachedAt: nullableDate,
      lateSync: z.boolean(),
    }),
  ),
  rooms: z.array(z.object({ levelId: z.string(), roomId: z.string() })),
});
export type DrillView = z.infer<typeof DrillView>;

export const DrillHistoryItem = z.object({
  id: z.string(),
  scope: z.enum(['school', 'class']),
  className: z.string().nullable(),
  state: DrillStateSchema,
  startedAt: date,
  endedAt: nullableDate,
  expected: z.number().nullable(),
  confirmed: z.number().nullable(),
});
export type DrillHistoryItem = z.infer<typeof DrillHistoryItem>;

export const DrillListResponse = z.object({
  active: z.array(DrillView),
  history: z.array(DrillHistoryItem),
});

export const LiveDrill = z.object({
  id: z.string(),
  scope: z.enum(['school', 'class']),
  className: z.string().nullable(),
  startedAt: date,
  /** Null for staff. */
  myState: z.enum(['waiting', 'reached', 'confirmed']).nullable(),
});

export const LiveResponse = z.object({
  serverTime: z.number(),
  alert: AlertView.nullable(),
  drill: LiveDrill.nullable().default(null),
  my: z
    .object({
      status: StatusChip,
      lastReportAt: nullableDate,
      nextCheckinAt: nullableDate,
    })
    .nullable(),
  checkinIntervalMinutes: z.number(),
  planVersion: z.number().nullable(),
  ring: RingView.nullable(),
  meetup: z.object({ label: z.string() }).nullable(),
  latestAnnouncementId: z.string().nullable(),
  pendingRequests: z.number(),
  /** Unread chat messages; older API deployments don't send it. */
  unreadMessages: z.number().default(0),
  /** Admins: open hazard reports (new + seen); others 0. Older API deployments don't send it. */
  pendingHazards: z.number().default(0),
});
export type LiveState = z.infer<typeof LiveResponse>;

export const RealtimeTokenResponse = z.object({ tokenRequest: z.unknown().nullable() });
