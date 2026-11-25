import { z } from 'zod';
import { ALERT_SEVERITIES, ALERT_TYPES } from '../alerts/service';

const date = z.coerce.date();

/** Today's attendance for active students in scope. */
export const TodayCounts = z.object({
  present: z.number(),
  absent: z.number(),
  unmarked: z.number(),
  students: z.number(),
});
export type TodayCounts = z.infer<typeof TodayCounts>;

/** One school day: present ÷ (present + absent), whole percent. */
export const TrendPoint = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rate: z.number().nullable(),
  marked: z.number(),
});
export type TrendPoint = z.infer<typeof TrendPoint>;

export const GradeCounts = z.object({
  grade: z.number(),
  present: z.number(),
  absent: z.number(),
  unmarked: z.number(),
});
export type GradeCounts = z.infer<typeof GradeCounts>;

/** Counts only: the admin dashboard never carries a student's name. */
export const DashboardClass = z.object({
  id: z.string(),
  name: z.string(),
  adviserName: z.string().nullable(),
  students: z.number(),
  present: z.number(),
  absent: z.number(),
  unmarked: z.number(),
  alertsOff: z.number(),
});
export type DashboardClass = z.infer<typeof DashboardClass>;

/** Numbers come from the frozen report; null when the drill has none yet. */
export const DashboardDrill = z.object({
  id: z.string(),
  scope: z.enum(['school', 'class']),
  className: z.string().nullable(),
  endedAt: date,
  expected: z.number().nullable(),
  confirmed: z.number().nullable(),
  allAccountedMs: z.number().nullable(),
});
export type DashboardDrill = z.infer<typeof DashboardDrill>;

export const DashboardAlerts = z.object({
  last: z
    .object({
      id: z.string(),
      type: z.enum(ALERT_TYPES),
      severity: z.enum(ALERT_SEVERITIES),
      state: z.enum(['active', 'ended', 'cancelled']),
      startedAt: date,
      received: z.number(),
      sent: z.number(),
    })
    .nullable(),
  thisMonth: z.number(),
  cancelledThisMonth: z.number(),
});
export type DashboardAlerts = z.infer<typeof DashboardAlerts>;

export const AdminDashboard = z.object({
  role: z.literal('admin'),
  today: TodayCounts,
  byGrade: z.array(GradeCounts),
  trend: z.array(TrendPoint),
  classes: z.array(DashboardClass),
  drills: z.array(DashboardDrill),
  alerts: DashboardAlerts,
  counts: z.object({ teachers: z.number(), classes: z.number(), students: z.number() }),
});
export type AdminDashboard = z.infer<typeof AdminDashboard>;

export const TeacherDashboard = z.object({
  role: z.literal('teacher'),
  class: z
    .object({
      id: z.string(),
      name: z.string(),
      today: TodayCounts,
      trend: z.array(TrendPoint),
      lastDrill: z
        .object({
          id: z.string(),
          endedAt: date,
          expected: z.number(),
          confirmed: z.number(),
          medianArrivalMs: z.number().nullable(),
        })
        .nullable(),
    })
    .nullable(),
  school: z.object({ present: z.number(), students: z.number() }),
});
export type TeacherDashboard = z.infer<typeof TeacherDashboard>;

/** Students get 403: their Home uses only routes they already call. */
export const DashboardResponse = z.discriminatedUnion('role', [AdminDashboard, TeacherDashboard]);
export type DashboardResponse = z.infer<typeof DashboardResponse>;
