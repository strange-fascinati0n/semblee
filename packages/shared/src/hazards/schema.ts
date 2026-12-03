import { z } from 'zod';
import { CLOSE_REASONS, HAZARD_STATUSES, HAZARD_TYPES } from './service';

const date = z.coerce.date();
const nullableDate = date.nullable();

export const HazardReportInput = z
  .object({
    type: z.enum(HAZARD_TYPES),
    where: z.string().trim().min(3).max(120),
    note: z.string().trim().max(280).optional(),
    buildingId: z.string().min(1).max(100).nullish(),
    levelId: z.string().min(1).max(100).nullish(),
  })
  .refine((input) => Boolean(input.buildingId) === Boolean(input.levelId), {
    message: 'Pick both a building and a floor, or neither.',
  });
export type HazardReportInput = z.infer<typeof HazardReportInput>;

export const HazardReviewInput = z
  .object({
    action: z.enum(['resolve', 'close', 'link']),
    closeReason: z.enum(CLOSE_REASONS).optional(),
    reviewNote: z.string().trim().max(200).optional(),
    alertId: z.string().uuid().optional(),
  })
  .refine((input) => input.action !== 'close' || Boolean(input.closeReason), {
    message: 'Pick a reason.',
  })
  .refine((input) => input.action !== 'link' || Boolean(input.alertId), {
    message: 'Pick the active alert.',
  });
export type HazardReviewInput = z.infer<typeof HazardReviewInput>;

export const HazardListQuery = z.object({
  status: z.enum(['open', 'all']).default('all'),
  scope: z.enum(['mine', 'class']).default('mine'),
  alertId: z.string().uuid().optional(),
});

/** Staff-only fields are null for the reporter, and the close reason is null for students. */
export const HazardReportItem = z.object({
  id: z.string(),
  type: z.enum(HAZARD_TYPES),
  where: z.string(),
  note: z.string().nullable(),
  buildingId: z.string().nullable(),
  levelId: z.string().nullable(),
  status: z.enum(HAZARD_STATUSES),
  closeReason: z.enum(CLOSE_REASONS).nullable(),
  reviewNote: z.string().nullable(),
  alertId: z.string().nullable(),
  createdAt: date,
  seenAt: nullableDate,
  reviewedAt: nullableDate,
  mine: z.boolean(),
  reporterName: z.string().nullable(),
  className: z.string().nullable(),
});
export type HazardReportItem = z.infer<typeof HazardReportItem>;

export const HazardListResponse = z.object({ reports: z.array(HazardReportItem) });

export const HazardDetail = HazardReportItem.extend({
  /** Admins only: for opening a chat with the reporter. */
  reporterId: z.string().nullable(),
  reporterFirstName: z.string().nullable(),
  seenByName: z.string().nullable(),
  reviewedByName: z.string().nullable(),
});
export type HazardDetail = z.infer<typeof HazardDetail>;

export const HazardDetailResponse = z.object({ report: HazardDetail });
export const HazardCreatedResponse = z.object({ report: HazardReportItem });
