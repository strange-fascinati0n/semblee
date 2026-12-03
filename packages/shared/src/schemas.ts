import { z } from 'zod';
import { ALERT_SEVERITIES, ALERT_TYPES } from './alerts/service';
import { isValidNewPassword } from './accounts/service';
import { PIN_KINDS } from './plan/schema';
import { EvacuationArea, SchoolInput } from './schools/schema';

const name = z.string().trim().min(1).max(80);
const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9.]*$/);
const uuid = z.string().uuid();
/** Any grade 1-12; the API then checks it against the school's own list. */
const grade = z.number().int().min(1).max(12);
const isoDate = z.coerce.date();

export const ChangePasswordInput = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().refine(isValidNewPassword, 'That password doesn’t meet the rules.'),
  })
  .strict();

export const CreateTeacherInput = z.object({
  displayName: name,
  username,
  classId: uuid.optional(),
  newClass: z.object({ grade: grade, section: name }).optional(),
});
export type CreateTeacherInput = z.infer<typeof CreateTeacherInput>;

export const CreateClassInput = z.object({
  grade: grade,
  section: name,
  adviserId: uuid.nullish(),
  homeRoomId: z.string().nullish(),
});

export const UpdateClassInput = CreateClassInput.partial();

export const CreateStudentInput = z.object({
  firstName: name,
  lastName: name,
  username: username.optional(),
  classId: uuid.optional(),
});
export type CreateStudentInput = z.infer<typeof CreateStudentInput>;

export const EmergencyContactInput = z.object({
  contactName: name,
  contactPhone: z.string().trim().min(3).max(30),
  relationship: z.string().trim().min(1).max(40),
  medicalNotes: z.string().trim().max(500).optional(),
});
export type EmergencyContactInput = z.infer<typeof EmergencyContactInput>;

export const HotlineInput = z.object({
  name: name,
  number: z.string().trim().min(3).max(30),
  description: z.string().trim().max(200).optional(),
});
export type HotlineInput = z.infer<typeof HotlineInput>;

export const ReorderInput = z.object({ ids: z.array(uuid).min(1) });

export const AlertInput = z.object({
  type: z.enum(ALERT_TYPES),
  severity: z.enum(ALERT_SEVERITIES),
  message: z.string().trim().min(1).max(280),
  targetBuildingId: z.string().nullish(),
  /** Escalating a hazard report: it is marked escalated once the alert exists. */
  hazardReportId: uuid.optional(),
});
export type AlertInput = z.infer<typeof AlertInput>;

export const AlertUpdateInput = z.object({
  message: z.string().trim().min(1).max(280),
  severity: z.enum(ALERT_SEVERITIES),
});

export const AlertEndInput = z.object({ endNote: z.string().trim().max(280).optional() });

export const DeviceInput = z.object({
  expoPushToken: z.string().min(1).max(200),
  notificationsAllowed: z.boolean(),
  platform: z.string().max(20),
  appVersion: z.string().max(40),
});

export const PushReceivedInput = z.object({
  deliveryId: uuid,
  event: z.enum(['received', 'opened']),
  /** Already corrected to server time by the device's clock offset. */
  at: isoDate,
});

export const StatusReportInput = z.object({
  alertId: uuid,
  status: z.enum(['safe', 'needs_help']),
  note: z.string().trim().max(200).optional(),
  deviceTime: isoDate,
  queued: z.boolean().default(false),
});
export type StatusReportInput = z.input<typeof StatusReportInput>;

export const DrillStartInput = z.object({
  scope: z.enum(['school', 'class']),
  classId: uuid.nullable().optional(),
});
export type DrillStartInput = z.input<typeof DrillStartInput>;

export const DrillReachInput = z.object({
  deviceTime: isoDate,
  queued: z.boolean().default(false),
});

export const DrillConfirmInput = z.object({ studentId: z.string().min(1), confirmed: z.boolean() });

export const DrillRoomInput = z.object({
  levelId: z.string().min(1),
  roomId: z.string().min(1),
  cleared: z.boolean(),
});

export const StatusOverrideInput = z.object({
  status: z.enum(['safe', 'needs_help']),
  note: z.string().trim().max(200).optional(),
});

export const FoundInput = z.object({ note: z.string().trim().min(1).max(200) });

export const AttendanceInput = z.object({
  studentId: uuid,
  status: z.enum(['present', 'absent']),
});

export const AllPresentInput = z.object({ classId: uuid });

export const SettingsInput = z.object({
  checkinIntervalMinutes: z.number().int().min(1).max(60),
  /** Optional: app builds from before schools send only the interval. */
  evacuationArea: EvacuationArea.optional(),
});

export const RingInput = z.object({ studentId: uuid });

export const AnnouncementInput = z.object({
  /** Null sends to all classes; admins only. */
  classId: uuid.nullable(),
  text: z.string().trim().min(1).max(500),
});

export const PinInput = z.object({
  kind: z.enum(PIN_KINDS),
  label: z.string().trim().min(1).max(60),
  buildingId: z.string().min(1),
  levelId: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  classId: uuid.nullish(),
});

export const PinMoveInput = PinInput.partial();

export const MeetupRequestInput = z.object({
  buildingId: z.string().min(1),
  levelId: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  note: z.string().trim().max(200).optional(),
});

export const MeetupReviewInput = z.object({
  decision: z.enum(['approve', 'reject']),
  reviewNote: z.string().trim().max(200).optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
});

export const LocationInput = z.object({
  alertId: uuid.nullable(),
  buildingId: z.string().min(1),
  levelId: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
});

export const UploadInput = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(1).max(100),
  size: z.number().int().positive(),
});

export const BootstrapInput = z.object({
  username,
  displayName: name,
  password: z.string().refine(isValidNewPassword),
  /** Without it, the first admin of the first school, as before. */
  school: SchoolInput.optional(),
});
