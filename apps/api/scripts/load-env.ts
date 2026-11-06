import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Loads `.env.local` for scripts. Variables already set win, so tests can override them. */
export function loadLocalEnv(): void {
  const file = join(import.meta.dirname, '../.env.local');
  if (existsSync(file)) process.loadEnvFile(file);
}
