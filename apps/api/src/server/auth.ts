import { expo } from '@better-auth/expo';
import { deactivatedMessage, type Role } from '@semblee/shared';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin, username } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import { env } from '@/env';
import { db } from './db';
import * as schema from './db/schema';

export const auth = betterAuth({
  appName: 'SEMBLEE',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8 },
  trustedOrigins: ['semblee://'],
  advanced: { database: { generateId: () => crypto.randomUUID() } },
  session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: true,
    storage: 'database',
    // Sign-in is limited per username in sign-in-limit.ts: a whole class shares one school IP.
    customRules: { '/sign-in/username': false },
  },
  user: {
    additionalFields: {
      displayName: { type: 'string', required: true, input: false },
      mustChangePassword: { type: 'boolean', required: true, defaultValue: true, input: false },
      archivedAt: { type: 'date', required: false, input: false },
      consentAcceptedAt: { type: 'date', required: false, input: false },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const [found] = await db
            .select({ archivedAt: schema.user.archivedAt, role: schema.user.role })
            .from(schema.user)
            .where(eq(schema.user.id, session.userId));
          if (found?.archivedAt) {
            throw new APIError('FORBIDDEN', {
              code: 'account_off',
              message: deactivatedMessage(found.role as Role),
            });
          }
        },
      },
    },
  },
  plugins: [
    username({ minUsernameLength: 3, maxUsernameLength: 40 }),
    admin({ defaultRole: 'student', adminRoles: ['admin'] }),
    expo(),
  ],
});
