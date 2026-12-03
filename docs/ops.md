# Operations

## Resources

| Resource | Name                                                                     | Region / plan        | Dashboard                                                      | Feeds                                        |
| -------- | ------------------------------------------------------------------------ | -------------------- | -------------------------------------------------------------- | -------------------------------------------- |
| GitHub   | `strange-fascinati0n/semblee` (private)                                  | personal             | https://github.com/strange-fascinati0n/semblee                 | Vercel deploys                               |
| Vercel   | `semblee-api`, team scope `pul4ng-k4rtily4`                              | `sin1`, Hobby        | https://vercel.com/pul4ng-k4rtily4/semblee-api                 | https://semblee-api.vercel.app               |
| Neon     | `semblee-db` (project `curly-dream-82557754`), branches `main` and `dev` | AWS Singapore, free  | Through the Vercel integration                                 | `DATABASE_URL`, `DATABASE_URL_UNPOOLED`      |
| R2       | `semblee-files`, `semblee-files-dev`                                     | APAC hint, free tier | https://dash.cloudflare.com                                    | `S3_*`; tokens are scoped to one bucket each |
| Ably     | app `semblee`                                                            | free                 | https://ably.com/accounts                                      | `ABLY_API_KEY`                               |
| Firebase | project ID `semblee-df9f6`, app `ph.tshs.semblee`                        | Spark                | https://console.firebase.google.com/project/semblee-df9f6      | `google-services.json`, FCM V1 key on EAS    |
| EAS      | `@strange_fascinati0n/semblee` (`3a7c6d08-10fc-4b2e-8a38-1748cc5b54b8`)  | free                 | https://expo.dev/accounts/strange_fascinati0n/projects/semblee | builds, updates, push                        |

## Environment variables

- Production and preview: Neon's `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `S3_*`, `ABLY_API_KEY`, `CRON_SECRET`, `APP_STAGE`.
- Production only: `BOOTSTRAP_TOKEN` (one-time use by `pnpm admin:bootstrap`).
- Development: the `dev` branch URLs, `DEV_DATABASE_ENDPOINT`, and `semblee-files-dev` credentials.
- EAS: `EXPO_PUBLIC_API_URL` (public by design), `GOOGLE_SERVICES_JSON` (file secret).

Check them with `pnpm env:check`, which prints names only.

## Ship

Follow the Ship section in `CLAUDE.md`: API first, then an update or a build.

- Roll back the API: `vercel rollback` (asks), then fix forward.
- Roll back an app update: `eas update:republish` the previous update (asks), then fix forward.
- Production migrations run only in the Vercel build, through `db:migrate:deploy`.

## Install a new APK

Open the install link from the build on the Android device, allow "install unknown apps" for the browser, and install. On the emulator, download the APK and run `adb install -r <file>.apk`.

## Create a school

The owner does this, once per school, with the production `BOOTSTRAP_TOKEN`. It creates the school (name, code, grades), its settings, the national hotlines and the school's first admin. The admin username must be free across all schools; start it with the school code. A code that already has an admin answers `school_exists`.

Either run `pnpm admin:bootstrap` in `apps/api` and fill in the school code, name and grades (the token is read from the local bootstrap file, the password is typed hidden), or use PowerShell:

```powershell
$token = 'PASTE_BOOTSTRAP_TOKEN_HERE'
$password = Read-Host 'New admin password (8+ characters, a letter and a number)'
$body = @{
  username    = 'srcc.admin'
  displayName = 'SRCC Health Office'
  password    = $password
  school      = @{
    name           = 'Senator Renato "Compañero" Cayetano Memorial Science and Technology High School'
    code           = 'srcc'
    grades         = @(7, 8, 9, 10, 11, 12)
    evacuationArea = 'school grounds'
  }
} | ConvertTo-Json -Depth 3
Invoke-RestMethod -Method Post -Uri 'https://semblee-api.vercel.app/api/bootstrap' `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType 'application/json; charset=utf-8' `
  -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

`ConvertTo-Json` escapes the quotes in the name; sending UTF-8 bytes keeps the ñ. A reply of `ok : True` means it worked; sign in on the app with the new username.

## Rotate keys

- **R2:** in Cloudflare, revoke the old bucket token. Create a new one with `POST /user/tokens`, using the "Workers R2 Storage Bucket Item Write" group on resource `com.cloudflare.edge.r2.bucket.<account>_default_<bucket>`. The S3 key ID is the token ID, and the secret is the SHA-256 of the token value. Update `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` with `vercel env add <NAME> <environment> --force`, piping the value in.
- **Ably:** create a key in the app, update `ABLY_API_KEY` in all environments, then revoke the old key. The account is billed by monthly active users: the app must use `@ably/pubsub-device` and the API `@ably/pubsub-server`.
- **Better Auth secret:** generate 32 random bytes and update `BETTER_AUTH_SECRET`. Everyone is signed out.
- **Cron:** generate and update `CRON_SECRET`.
- **FCM:** generate a new service account key in Firebase, upload it in EAS credentials, delete the file, and revoke the old key in Firebase.

The Cloudflare bootstrap token can create other tokens. Delete it from Cloudflare if you won't rotate soon, and create a new one from the "Create additional tokens" template when you need it.

## Free-tier watch list

| Service      | Limit we rely on                                                                                                              | When to act                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| EAS          | 15 Android builds a month                                                                                                     | Prefer `eas update`; plan native changes together                                    |
| Ably         | 200 connections, 6M messages a month                                                                                          | Students poll by design. Upgrade if staff connections or messages get near the limit |
| Neon         | 1 GB storage, 100 compute hours a month                                                                                       | Upgrade before real use if compute runs out                                          |
| Vercel Hobby | Non-commercial use, function and bandwidth limits, daily crons only (location purge at 02:00, message digest at 06:00 Manila) | Move to Pro if the school adopts it officially                                       |
| R2           | 10 GB, 1M writes and 10M reads a month                                                                                        | Plan backgrounds are small                                                           |

## Local Android builds on this PC

- The build needs CMake 3.31.6 from the Android SDK. See `.claude/rules/stack.md`.
- Native files build in `C:\sbx`; it can be deleted while no build is running.
- The PC has 16 GB of RAM. Gradle daemons plus the emulator can exhaust it and crash the emulator. Run `gradlew --stop` after a build, and start the emulator with `-memory 2048`.

## Running the paper's tests

No Android phone was available during setup. Everything below needs at least one real Android phone before it can be reported as a result.

- **Push speed:** for one alert, compare `push_delivery.sent_at` with `device_received_at`. Device times are corrected by the clock offset from `GET /api/time`. A missing `device_received_at` means unknown, because Android may not run the background handler with the app closed.
- **Delivery rate:** `receipt_status = 'ok'` means Expo handed the message to FCM. It doesn't prove the phone showed it. Pair it with a manual count of phones that rang.
- **"I Am Safe" load:** have every test phone tap at once, then time `status_report.created_at` against the roster update.
- **Battery:** measure standby and active use on real phones with Android's battery usage screen. Emulators can't measure this.
- **Functional pass:** use the phone checklist from the final report.

## Honest limits

Delivery is usually seconds but not guaranteed. Battery saver, phone-maker restrictions, Do Not Disturb and silent mode can delay or mute a notification. No full-screen takeover is promised.

## At launch (through Ops prompts)

iPhone support (Apple account), distribution to student phones (Play Store or managed install), a preview setup, backups and restore, wiping production test data, setting `APP_STAGE=live`, and replacing the consent placeholder after the school reviews it.

Before launch: wipe test data. Production test data includes `hazard_report` rows (they reference users, classes and alerts, so delete them before those).

## Test results so far

- 2026-11-06, emulator with the production APK: a TEST alert arrived with the app closed, and tapping it opened the banner. Delivery time was not measured. Run with `npx tsx scripts/test-alert.ts` in `apps/api`, which waits 30 s so one device can receive with the app closed. Swipe the app away; a force-stopped app gets no push. `npx tsx scripts/test-ring.ts` does the same for a ring, signed in as the adviser.
- `npx tsx scripts/test-drill.ts` in `apps/api` starts a class drill as the adviser (optional 30 s wait for a closed-app test), so the emulator can stay signed in as a student; press Enter to end it.
- 2026-11-06, emulator: the first floor plan published and showed on the Map tab. Background photo upload is still untested.
- 2026-11-07, emulator: a ring arrived with the app closed, with sound on the notification and the ringing screen. Started without `-no-audio`, or nothing is audible.
- 2026-11-07, Redmi 14C with a different student account, the first real phone: a ring arrived with the app open, with sound, and I HEAR IT worked. Before the notification fix, its 8 s sound played on after I HEAR IT. After the fix, I HEAR IT stopped all sound with the app open.
- 2026-11-07, same model, app closed and screen off, phone on silent plus Do Not Disturb: the ring still arrived and vibrated, with no notification sound. The ring screen stayed loud because it plays at media volume. One run on one phone, delivery time not measured. Battery saver is untested.
- 2026-11-07, same model: the check-in reminder played its short sound after I AM SAFE during a test alert.
- 2026-11-07, emulator and Redmi 14C as separate roles: live roster updates, background photo upload, pinch zoom on the map and the look checks passed, except dark mode.
- 2026-11-07: announcement notifications, meet-up approve and reject, and dark mode passed. Remove pin worked once the update loaded.
- 2026-11-07: the assembly point is in School Grounds. Feature A routes showed correctly on 3F and 1F on the emulator.
- 2026-11-18, emulator, production app: the staff drill banner opens Drills; End drill early asks first and shows Ended early; the back button closes the confirmation box and leaves Drills; large text fits on Drills. As a student with the app closed, the drill notification arrived and opened the blue banner; Reached safe zone tapped offline said it would send later, synced when back online, and the adviser saw Reached · sent late. The Drill ended notification arrived. The drill sound was not heard by Claude (owner to confirm).
- Not yet tested: Edit position then approve after its fix, drills on a real phone, and merged drills keeping cleared rooms.
