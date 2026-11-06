import { createEnv } from '@t3-oss/env-nextjs';
import { envShape } from './env.schema';

export const env = createEnv({
  server: envShape,
  client: {},
  experimental__runtimeEnv: {},
  skipValidation: process.env.SKIP_ENV_VALIDATION === '1',
  emptyStringAsUndefined: true,
});
