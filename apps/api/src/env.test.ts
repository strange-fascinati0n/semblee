import { describe, expect, it } from 'vitest';
import { checkDevDb } from '../scripts/assert-dev-db';
import { findEnvProblems } from './env.schema';

const complete = {
  DATABASE_URL: 'postgres://u:p@ep-dev-1.neon.tech/db',
  DATABASE_URL_UNPOOLED: 'postgres://u:p@ep-dev-1.neon.tech/db',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
  S3_ENDPOINT: 'https://example.com',
  S3_REGION: 'auto',
  S3_BUCKET: 'bucket',
  S3_ACCESS_KEY_ID: 'id',
  S3_SECRET_ACCESS_KEY: 'secret',
  ABLY_API_KEY: 'key',
  CRON_SECRET: 'cron',
  APP_STAGE: 'prelaunch',
};

describe('findEnvProblems', () => {
  it('passes a complete environment', () => {
    expect(findEnvProblems(complete)).toEqual([]);
  });

  it('names a missing variable and never its value', () => {
    const { ABLY_API_KEY: _removed, ...rest } = complete;
    expect(findEnvProblems(rest)).toEqual(['ABLY_API_KEY']);
  });

  it('rejects a bad stage', () => {
    expect(findEnvProblems({ ...complete, APP_STAGE: 'other' })).toEqual(['APP_STAGE']);
  });
});

describe('checkDevDb', () => {
  const good = {
    DATABASE_URL: 'postgres://u:p@ep-dev-1-pooler.c-2.ap-southeast-1.aws.neon.tech/db',
    DEV_DATABASE_ENDPOINT: 'ep-dev-1',
  };

  it('accepts the dev branch, pooled or direct', () => {
    expect(checkDevDb(good)).toBeNull();
    expect(
      checkDevDb({ ...good, DATABASE_URL: 'postgres://u:p@ep-dev-1.neon.tech/db' }),
    ).toBeNull();
  });

  it('refuses another database', () => {
    expect(
      checkDevDb({ ...good, DATABASE_URL: 'postgres://u:p@ep-prod-9.neon.tech/db' }),
    ).toMatch(/not the dev/);
  });

  it('refuses a similar endpoint name', () => {
    expect(
      checkDevDb({ ...good, DATABASE_URL: 'postgres://u:p@ep-dev-10.neon.tech/db' }),
    ).toMatch(/not the dev/);
  });

  it('refuses a missing endpoint', () => {
    expect(checkDevDb({ DATABASE_URL: good.DATABASE_URL })).toMatch(/DEV_DATABASE_ENDPOINT/);
  });

  it('refuses to run on Vercel', () => {
    expect(checkDevDb({ ...good, VERCEL: '1' })).toMatch(/Vercel/);
  });

  it('refuses a missing or broken URL', () => {
    expect(checkDevDb({ DEV_DATABASE_ENDPOINT: 'ep-dev-1' })).toMatch(/DATABASE_URL/);
    expect(checkDevDb({ ...good, DATABASE_URL: 'nonsense' })).toMatch(/DATABASE_URL/);
  });
});
