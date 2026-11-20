# SEMBLEE

Real-time emergency alert and tracking app for schools, starting with Taguig Science High School: health admins, advisers and their students (minors). Expo dev build for Android (SDK 58) plus a Next.js API on Vercel, Neon Postgres, R2, Ably and Expo Push. JS changes ship with `eas update`; native changes need a new APK. iPhone comes later.

`docs/` is the index (`plan.md`, `decisions.md`, `ops.md`): read only what the task needs, Grep first.

## Commands

`pnpm dev` (API + Expo), `pnpm android` (local dev build), `pnpm typecheck`, `pnpm test`, `pnpm check`, `pnpm verify`, `pnpm doctor`, `pnpm env:check`, `pnpm db:generate`, `db:studio`, `db:migrate`, `db:seed`. `db:migrate` and `db:seed` refuse any database but `dev`; Vercel's build runs `db:migrate:deploy`. Emulator: `emulator -avd Medium_Phone`.

## Folders

- `apps/mobile/src/app`: expo-router routes and layouts per role; thin.
- `apps/mobile/src/features/<x>`: screen components and TanStack Query hooks.
- `apps/mobile/src/components`: screen wrapper, banners, chips, states; `ui/` for primitives.
- `apps/mobile/src/lib`: api, auth, realtime, notifications, offline queue, theme tokens.
- `apps/api/src/app/api`: thin route handlers. `src/features/<x>`: queries and logic. `src/server`: auth, authz, storage, push, realtime, audit, db.
- `apps/api/drizzle`: generated migrations. `apps/api/scripts`: env check, dev-db guard, seed, admin bootstrap, sounds.
- `packages/shared/src`: Zod schemas, pure rules, permissions, formats, api types, tests.

## Code rules

- Pure rules and Zod schemas in `packages/shared`; thin route handlers and screens.
- `requirePermission()` and `requireClassAccess()` on every protected route; new actions go into `permissions.ts`; Zod at every boundary.
- Realtime messages carry no personal data; push payloads carry no locations, contacts or notes.
- App libraries only via `npx expo install`, native ones flagged for a new build. No secrets in the app or `EXPO_PUBLIC_` vars.
- UTC stored, Asia/Manila shown; UUID keys; archive, don't delete. No Vercel-only APIs; no new dependency without a one-line reason.
- Additive migrations only, never edit applied ones; API changes stay backward compatible with older app builds.
- Never change an existing notification channel; add a new versioned id.

## UI rules

Tokens in one theme file; shared primitives first; every screen in the safe-area/keyboard wrapper; loading, empty, error and offline states; tap targets ≥48dp; both themes and large text; status shown as text plus color; drills always blue, never red or orange; native controls before our own.

## Privacy rules

Students are minors. Every record belongs to one school; no one sees, receives or changes another school's data. Minimum data only: no birthdate, address, student photos or GPS. Server-side role gates on every route; teachers see details only for their own class; everyone sees names and status chips on the summary. Location only during an active alert or after "Share my location", deleted 24 h after the alert ends. Emergency contact and medical notes: the student, and admins only during an active alert, each view written to `audit_log`. No personal data in logs, analytics or crash output. Never claim guaranteed delivery, lock-screen takeover, or overriding silent mode or Do Not Disturb.

## Work rhythm

- Plan against the real code first: read the files the prompt names and every component of the changed screens. The plan covers: slices; per changed screen, now → after (no doubled controls, native ones included); the case table (text and controls per role and record kind); the ripple (other places that show, notify, export or reset the same data); API changes and whether older app builds keep working; whether native code changes (new build needed); where prompt and code disagree. One approval, then build straight through.
- Local branch (`feat/<slug>`, `fix/<slug>`), never pushed (see Ship).
- Run commands that ask permission (`npx expo install`, `pnpm add`) right after approval, while I'm at the keyboard. App libraries only via `npx expo install`; note in the plan if one adds native code.
- Per slice: `pnpm check` (lint, types, unit tests), then commit.
- Read each needed file once, Grep/Glob first; trim long output (`| Select-Object -Last 40`); summarize, don't paste files or diffs to me.
- When screens change: one look check per changed screen in the development build on the Android emulator (rebuild with `npx expo run:android` only when native code changed; otherwise Metro reloads), with the case table's roles and record kinds: light and dark (`adb shell cmd uimode night yes|no`), keyboard open on forms, large text (`adb shell settings put system font_scale 1.3`, then back to 1.0) when text changes, the Android back button, and the alert, drill and ringing states where the screen shows them. View screens with `adb exec-out screencap -p` into the scratchpad and delete them after; never commit screenshots. Fix doubled/missing controls, content under the status bar, navigation bar or keyboard, overflow, cut-off text, tap targets under 48dp, wrong wording, emergency colors losing contrast. Skip for logic-only work. Errors come from the Metro output and `adb logcat -s ReactNativeJS`.
- Failing check: fix the cause, re-run only that check. After 3 different failed fixes, stop and tell me.
- End: one docs commit (one line in `docs/plan.md`: what shipped, migration, new build or update, owner to-dos; decisions only for choices I'd care about; other docs only where facts changed). Stop the dev servers, run `pnpm verify` once, ship.
- After compaction: re-read `docs/plan.md` and continue from the first unfinished slice.

## Tests (unit only)

- Pure functions where mistakes are costly (in `packages/shared` and the API): permissions for the three tiers and class scoping, status rules and who may override what, check-in overdue rules, attendance and summary counts, alert severity and lifecycle rules, drill timing and report math, floor plan geometry, Asia/Manila date boundaries, upload validation, which text/control shows per case.
- No device, emulator, database or network; mock external services (Expo Push, Ably, R2). No tests of screens, styling or pass-through code. No e2e (Detox, Maestro), component tests, screenshot scripts or DB test setups unless I ask.

## Ship (until launch: straight to production)

I test on production: the API at https://semblee-api.vercel.app and the production app on my Android phone (an internal APK from the EAS `production` profile, channel `production`). Test data is wiped before launch. The `git push`, `eas update` and `eas build` prompts are my OK. Until I have an Android phone, the emulator stands in for it; real-device behaviour stays marked untested.

Production path (default):

1. After `pnpm verify` passes and all is committed: `git push origin HEAD:main` (fast-forward). If rejected: `git rebase origin/main`, `pnpm check`, push again.
2. If the API changed: poll `vercel ls --prod 2>&1` (in `apps/api`) every 20 s (max 10 min) for that commit's deployment; don't wait for CI. Then `curl` production `/api/health` and the feature's main route.
3. If the app changed, after the API is live, in `apps/mobile`: compare the fingerprint with the current production build (EAS fingerprint commands for the installed `eas-cli`; runtime version policy is `fingerprint`).
   - Same fingerprint (JS-only change): `eas update --channel production --environment production --message "<what shipped>"`.
   - Changed (native change): `eas build --profile production --platform android`, wait for it, give me the install link. Then tell me how many Android builds remain this month (free plan: 15).
4. `git switch main && git pull --ff-only && git branch -d <branch>`.
5. Report what shipped (update or new build), how to get it on my phone (reopen the app twice for an update; install link for a build), and a short checklist for my phone per role and case (dark mode, keyboard, large text, app closed for notifications). Last line: "Safe to close" (or what's still running).

Failed API build: production keeps the old deployment; fix and push again. Broken API: `vercel rollback` (asks), then fix forward. Broken app update: `eas update:republish` the previous update (asks), then fix forward.

Risky changes: if I say "preview first" or the plan flags a data-changing migration, auth or permissions, push notification channels or sounds, env vars or infra, stop before step 1, name the risk and wait for my go.

Never touch production data (my own testing is mine). No other push, update, build, submit or deploy.

## Don't touch

Applied `drizzle/` files, `.env*`, `google-services.json`, the lockfile by hand, the Expo SDK version (upgrades via an Ops prompt).
