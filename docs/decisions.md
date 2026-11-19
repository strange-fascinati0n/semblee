# Decisions

Newest last.

- **1 · Name and package** (owner): SEMBLEE, slug `semblee`, Android package `ph.tshs.semblee`.
- **2 · Runtime** (owner): Expo SDK 58 development build, Android only for now; iPhone later via an Apple account.
- **3 · Backend** (owner): Next.js route handlers on Vercel (`sin1`), Neon Postgres (Singapore), private R2.
- **4 · Live updates** (default): Ably "changed" signals for teachers and admins; students use push plus polling (15 s during an alert, 60 s otherwise).
- **5 · Timed rules** (default): overdue computed in a SQL view; one daily cron purges locations.
- **6 · Sign-in** (owner): username and password, no public sign-up; admin creates teachers, teachers create students; temporary passwords changed at first sign-in.
- **7 · Summary names** (owner): all roles see names and status chips of every class; details stay class-gated.
- **8 · Test device** (owner, 2026-11-06): the owner has no Android phone. The Android emulator stands in for "my phone"; real-device behaviour and the paper's push speed, delivery rate and battery tests stay marked untested until a real phone is borrowed. A friend's Redmi 14C became the first real phone on 2026-11-07; see `docs/ops.md` for what ran on it.
- **9 · Cloudflare token** (default): Cloudflare's API Tokens permission only comes through the "Create additional tokens" template, so one such token creates the R2 tokens instead of a single token with both permissions.
- **10 · Ably packages** (default): this account is billed by monthly active users and refuses the `ably` package (40168, and 40161 with no client ID). The app uses `@ably/pubsub-device` and the API uses `@ably/pubsub-server` instead.
- **11 · pnpm linker** (default): `nodeLinker: hoisted`, because Metro could not resolve `react-native-css-interop` under the isolated linker.
- **12 · eas-cli** (default): installed globally only; as a project dependency it breaks frozen installs under pnpm's minimum release age policy.
- **13 · Expo push security** (default): off, so no `EXPO_ACCESS_TOKEN` for now.
- **14 · Vercel config** (owner's prompt): `vercel.json` kept although Vercel now recommends `vercel.ts`.
- **15 · FOR SCHOOL REVIEW: consent text** (default): the first sign-in notice is placeholder wording. It needs review against the Data Privacy Act of 2012 (RA 10173), plus school and parent consent, before real students use the app.
- **16 · Sign-in limit** (default): five failed tries per username, not per IP, because a whole class shares one school IP. Failed tries are stored in Better Auth's `rate_limit` table.
- **17 · One first migration** (default): all MVP tables shipped in the first migration, because access checks depend on classes and alerts from day one.
- **18 · Found** (default): marking Found also records a Safe report, so the student doesn't turn Overdue from an old report.
- **19 · Hoisted install and Reusables** (default): React Native Reusables Button, Text and Input come from its CLI; sheets, chips and rows are our own small components on the same tokens.
- **20 · Emergency orange** (default): `#BF5B00` is used behind white text, because the brand `#F57C00` only reaches 2.9:1.
- **21 · Floor plan measurements** (owner, 2026-11-07): the school has no real measurements, so the plan is traced at an assumed 0.04 m per image pixel. The app shows no room sizes or distances. Coordinates stay in meters internally; when real measurements exist, show them again.
- **22 · No measure tool** (owner, 2026-11-07): feature A leaves it out, because decision 21 hides measurements and it would only show guesses.
- **23 · Hallway routes** (default): routes run on the device over hallway and stairs rooms. A room connects to any hallway within 1 m, so doors aren't required. Stairs connect when they overlap on neighbouring levels. Elevators are never used. With no path, the map shows a direct line and says so. Routes are labeled "Suggested route", because the plan is traced from images, not surveyed.
- **24 · Layer locks** (default): they last for the editing session and aren't saved with the plan.
- **25 · Drills** (owner, 2026-11-07): a drill is a class or the whole school evacuating to the evacuation point. It completes when every expected student is confirmed in person by an adviser or admin; a student's own tap alone doesn't complete it. Students marked absent today aren't expected.
- **26 · Drill rules** (default): a real alert stops running drills and blocks new ones. A school drill merges running class drills and keeps their arrivals. Advisers see counts for every class in a drill but names only for their own. Admins may end any drill; an adviser only one they started. Drills never touch status or attendance.
- **27 · Drill reports** (default, 2026-11-19): a report is frozen when the drill ends; drills that ended before reports existed are rebuilt on first open and say so. Admins see every report; advisers see their class's and school drills, with names only for their own class; students see none. Floors come from each class's home room, not where students were: the room marked in the editor, else the one room with the class's name (owner, 2026-11-19). Notification numbers are what phones and Expo reported back, never proof of delivery. A drill still running after 2 hours ends itself, saved as ending at the 2-hour mark.
