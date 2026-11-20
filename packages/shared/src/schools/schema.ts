import { z } from 'zod';

export const DEFAULT_EVACUATION_AREA = 'school grounds';

export const SchoolGrades = z
  .array(z.number().int().min(1).max(12))
  .min(1)
  .refine(
    (grades) => grades.every((grade, i) => i === 0 || grade > grades[i - 1]!),
    'List each grade once, from lowest to highest.',
  );

export const EvacuationArea = z.string().trim().min(1).max(40);

/** A school as the owner creates it through the bootstrap route. */
export const SchoolInput = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().regex(/^[a-z0-9]{2,12}$/),
  grades: SchoolGrades,
  evacuationArea: EvacuationArea.default(DEFAULT_EVACUATION_AREA),
});
export type SchoolInput = z.infer<typeof SchoolInput>;

/** What a signed-in user learns about their own school. */
export const SchoolView = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  grades: z.array(z.number()),
  evacuationArea: z.string(),
});
export type SchoolView = z.infer<typeof SchoolView>;
