# SEMBLEE

Real-time emergency alert and tracking app for Taguig Science High School, a Grade 11–12 STEM research innovation project supporting SDG 3 and SDG 11. It speeds up location-aware communication during fires, earthquakes and medical incidents.

## Setup

Needs Node 24, pnpm, Android Studio and the Android emulator.

```
pnpm install
vercel env pull apps/api/.env.local --environment=development   # run in apps/api after linking
pnpm db:migrate && pnpm db:seed
pnpm dev        # API on port 3000 + Expo dev server
pnpm android    # build and install the development app on the emulator
```

## Scripts

| Script                                                   | What it does                                                |
| -------------------------------------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                                               | API and Expo dev server                                     |
| `pnpm android`                                           | Local development build                                     |
| `pnpm check`                                             | Lint, types, unit tests                                     |
| `pnpm verify`                                            | `check`, API build, Android bundle                          |
| `pnpm db:generate`, `db:migrate`, `db:seed`, `db:studio` | Database, dev branch only                                   |
| `pnpm admin:bootstrap`                                   | Creates the first production admin; prompts in the terminal |
| `pnpm env:check`                                         | Lists set and missing env vars, never values                |
| `pnpm doctor`                                            | Expo project health check                                   |

## Architecture

- `apps/mobile`: Expo dev build for Android with expo-router.
- `apps/api`: Next.js route handlers on Vercel, with Neon Postgres, private R2, Ably "changed" signals and Expo Push.
- `packages/shared`: Zod schemas, pure rules, permissions and formats used by both.

## Installing the app

Production builds are internal APKs from EAS. Open the install link on an Android device, allow installing unknown apps, and install. Small updates arrive on their own: reopen the app twice. See `docs/ops.md`.
