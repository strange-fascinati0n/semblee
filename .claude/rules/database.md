---
paths:
  - apps/api/src/server/db/**
  - apps/api/drizzle/**
  - '**/queries.ts'
---

# Database

- Change the schema, run `pnpm db:generate`, read the generated SQL, confirm it is additive, then `pnpm db:migrate` (dev database only). Never `drizzle-kit push`.
- Production migrates only through the Vercel build (`db:migrate:deploy`). Data-changing migrations count as risky changes.
- Non-additive change: stop and propose expand-then-contract. Never edit an applied migration.
- Naming: snake_case tables and columns, singular table names, `uuid` primary keys with `defaultRandom()`.
- Timestamps are `timestamptz` in UTC; `created_at` on every table.
- Archive with `archived_at`; don't delete rows. The location purge cron is the one exception.
