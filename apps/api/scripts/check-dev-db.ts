import { assertDevDb } from './assert-dev-db';
import { loadLocalEnv } from './load-env';

loadLocalEnv();
try {
  assertDevDb();
} catch (error) {
  console.error(`Stopped: ${(error as Error).message}`);
  process.exit(1);
}
