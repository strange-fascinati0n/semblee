# Decisions

Newest last.

- **1 · Name and package** (owner): SEMBLEE, slug `semblee`, Android package `ph.tshs.semblee`.
- **2 · Runtime** (owner): Expo SDK 58 development build, Android only for now; iPhone later via an Apple account.
- **3 · Backend** (owner): Next.js route handlers on Vercel (`sin1`), Neon Postgres (Singapore), private R2.
- **4 · Live updates** (default): Ably "changed" signals for teachers and admins; students use push plus polling (15 s during an alert, 60 s otherwise).
- **5 · Timed rules** (default): overdue computed in a SQL view; one daily cron purges locations.
- **6 · Sign-in** (owner): username and password, no public sign-up; admin creates teachers, teachers create students; temporary passwords changed at first sign-in.
- **7 · Summary names** (owner): all roles see names and status chips of every class; details stay class-gated.
- **8 · Test device** (owner, 2026-11-06): the owner has no Android phone. The Android emulator stands in for "my phone"; real-device behaviour and the paper's push speed, delivery rate and battery tests stay marked untested until a real phone is borrowed.
- **9 · Cloudflare token** (default): Cloudflare's API Tokens permission only comes through the "Create additional tokens" template, so one such token creates the R2 tokens instead of a single token with both permissions.
- **10 · Ably client identity** (default): the key refuses requests with no client identity (40161), so the API's REST client sets `clientId: semblee-api`.
- **11 · pnpm linker** (default): `nodeLinker: hoisted`, because Metro could not resolve `react-native-css-interop` under the isolated linker.
- **12 · eas-cli** (default): installed globally only; as a project dependency it breaks frozen installs under pnpm's minimum release age policy.
- **13 · Expo push security** (default): off, so no `EXPO_ACCESS_TOKEN` for now.
- **14 · Vercel config** (owner's prompt): `vercel.json` kept although Vercel now recommends `vercel.ts`.
