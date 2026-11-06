import { z } from 'zod';

export const envShape = {
  DATABASE_URL: z.string().url(),
  DATABASE_URL_UNPOOLED: z.string().url(),
  DEV_DATABASE_ENDPOINT: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  ABLY_API_KEY: z.string().min(1),
  EXPO_ACCESS_TOKEN: z.string().optional(),
  BOOTSTRAP_TOKEN: z.string().optional(),
  CRON_SECRET: z.string().min(1),
  APP_STAGE: z.enum(['prelaunch', 'live']),
};

/** Names of the variables that are missing or invalid. Never returns values. */
export function findEnvProblems(source: Record<string, string | undefined>): string[] {
  const result = z.object(envShape).safeParse(source);
  if (result.success) return [];
  return [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
}
