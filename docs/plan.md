# Plan

SEMBLEE is a real-time emergency alert and tracking app for Taguig Science High School. Users are health admins, advisers and their students (minors). Jobs: broadcast alerts and all-clears, account for every student per class, show the school's own floor plan with routes, run and measure drills (later), give everyone the hotline directory.

## Phases

- [x] Phase 0: Preflight
- [x] Phase 1: Plan (approved 2026-11-06)
- [x] Phase 2: Scaffold, gates, agent files
- [x] Phase 3: Provision
- [x] Phase 4: Foundations
- [x] Phase 5: First release (API live; APK build 166f93a5; owner bootstrap pending)
- [x] Phase 6: MVP
  - [x] 1. Accounts and the three tiers
  - [x] 2. School summary dashboard
  - [x] 3. Floor plan maker and viewer, pins, meet-up requests, straight-line route
  - [x] 4. Hotlines
  - [x] 5. Alerts and push
  - [x] 6. "I Am Safe", check-in, roster, roll call, Missing/Found
  - [x] 7. Ring command
  - [x] 8. Class announcements
  - [x] Look check (not every screen; see final report)
- [x] Phase 7: Wrap-up

## Roadmap after the MVP

- [x] Feature prompt A: advanced editor tools and hallway-following routes. Built from the roadmap line; the prompt file was not available.
- [x] Feature prompt B: drills. Built from the owner's definition and the roadmap line.
- [x] Feature prompt C: post-drill report, headline part. Built from the roadmap line; by assembly point is left out (one assembly point, arrivals don't record which).
- Feature prompt D: heat map, PDF and CSV export, trends, notes and action items.
- Ops, after Apple account: iPhone support. Ops at launch: Play Store or managed install, preview environment, backups, wipe production test data.

## Waiting for the PC

App changes pushed from cloud sessions are listed here until the PC publishes them.

Nothing waiting.

## Shipped

- Landing Research section: buttons to the research paper, extended abstract and ad video on Google Drive (opened in a new tab; the files must stay shared as anyone with the link), plus a Research link in the top bar, 2026-12-06. No migration. API only.

- Landing copy: footer says Grade 12, the iPhone card explains the Mac and Apple Developer cost, and a secret link at the very bottom opens a rickroll on YouTube, 2026-12-06. No migration. API only.

- Landing page: `semblee-api.vercel.app/` (dark hero, Download for Android, platform cards, install steps, features, privacy; light/dark, phone-first, `noindex`) and `/download`, which redirects to the production APK (build d24290db) until its EAS link expires 2026-12-09 14:45 UTC, then shows "New download coming soon"; booth QR in `expo-print/` (not committed), 2026-12-06. No migration, no app change. API only. Owner to-dos: before Dec 9, make a new production build or pick a permanent host and update `apps/api/src/features/landing/apk.ts`; the APK is now public, while sign-in still needs a school account.

- Hazard reports: students and advisers report a hazard (type, building and floor from the map, where, note) from Hotlines, Home or More; admins review them (Hazard reports in More, a Home card and badge), escalate one through Trigger alert or link it to the active alert, resolve or close it; reporters follow the status, advisers see their class's reports; new `hazards-v1` push channel for admins, 2026-12-03. Migration 0007 (additive). JS update, no new build. Owner to-dos: none; older admin builds get hazard pushes on Android's Miscellaneous channel until they take the update.

- Look overhaul and first run: SEMBLEE-red accent with dark-ink buttons, card-style lists, a stepped onboarding (Welcome, Privacy, Password, Alerts, Contact, You're all set), a spotlight tour per role (App tour in Profile/More), and Light/Dark/System applying at once, 2026-11-26. No migration, no API change. App update needed (not yet published). Look-checked on the emulator only for admin (onboarding, tour, More, Profile, Classes, roster, light/dark/System, 1.3x text); teacher, student, fresh-account onboarding, contact step, sheets, reduce motion and alert/drill/ring states not checked. Owner to-do: publish the update, then run the phone checklist.

- PC pass on Messages and the sign-in logo: look-checked on the emulator; fixed the chat composer hiding behind the keyboard on screens with a header, and a student Home crash whenever an announcement existed (announcement Reply), 2026-11-25. No migration. Published with Messages and the sign-in logo in update 01a21325 (Android, build 166f93a5). Owner to-do: check on the phone.

- Fix: sign-in shows the real app icon and the red SEMBLEE wordmark again, replacing the redesign's wine-red target tile (owner), 2026-11-25. No migration. Published in update 01a21325 on 2026-11-25.

- Messages: one-to-one chats (adviser ↔ own students, admin ↔ any student, staff ↔ staff; never student ↔ student), a group per class and one staff group, private student replies to announcements quoting them, reports that let admins read that chat (each view in `audit_log`), push without message text on new channel `messages-v1`, quiet hours 9 PM–6 AM Manila with a 6 AM digest cron, 30 messages a minute, text only and no edits, 2026-11-25. Migration 0006 (new tables only). API on push; app published in update 01a21325 on 2026-11-25. Owner to-dos: check the new daily cron deploys on the Vercel plan; tell staff and families that reported chats can be read by admins.

- PC pass on role dashboards: classes table headers are icons with a legend (words wrapped mid-word), wine-red brand accents (decision 40), redesigned sign-in, forms move above the Android keyboard (edge-to-edge had stopped the window resizing), drill buttons are finally blue (the old style override never applied), 2026-11-25. No migration. Update 5ff1036e (Android, build 166f93a5). Owner to-do: check on the phone.

- Role dashboards on Home: admin (today donut and per-grade bars, 10-school-day attendance trend, classes table, last 6 drills, alerts, requests, counts), teacher (own class today with Roll call, trend, needs attention, last drill, school row), student (my status, announcement, 2 hotlines, evacuation area, emergency contact set or not); a blue drill card first while a drill runs; during an active alert Home is the unchanged school summary; new School summary screen; `GET /api/dashboard` with the new `dashboard.view` action, 2026-11-25. No migration. API on push; published in update 5ff1036e on 2026-11-25.

- iOS-style polish: press scale on every pressable, grouped lists with icon tiles, large titles on tabs, status chip icons, skeleton loading, icon empty/error states with hints, draggable sheets with fade backdrop, tab icon pop, stack slide, banner entrance, Home card entrance, haptics at key moments; emergency surfaces keep color, size, wording and order, 2026-11-25. No migration. Published in update 5ff1036e on 2026-11-25.

- Multi-school prototype: every record belongs to one school (TagSci, plus SRCC as test data); class, alert, drill, plan, pin, meet-up, hotline, announcement, settings and audit rows are scoped to the signed-in user's school, another school's ids answer as not found; per-school realtime channels (legacy names kept for TagSci), grades, evacuation area and username prefix; schools created through `POST /api/bootstrap`, 2026-11-20. Migration 0005 (new table, new columns with a TagSci default, index swaps). Update only (API first). Owner to-dos: create SRCC in production with the bootstrap curl in `ops.md`; SRCC users need the new app update for live refresh.

- Feature C: post-drill report (headline numbers, arrivals curve, by class and home-room floor, notification reports, data quality, names per role), opened from Past drills; forgotten drills end after 2 h; Undo after an adviser-only check returns to Not yet; same-named rooms are numbered; the staff drill banner hides on Drills, 2026-11-19. Migration 0004 (new table only). Update only. Home room: the room marked in the editor, else the one room named like the class.

- Fix: admins can slide to send an alert on Android; merged drills keep cleared rooms; quick messages name School Grounds, 2026-11-07. No migration. Update only.

- Feature B: class and school drills with Reached safe zone, adviser confirmation, room clearing and history, 2026-11-07. Migration 0003 (new tables only). Update only. Owner to-do: run a real drill.

- Fix: the app follows system dark mode while open; every editor tool has a text label; routes guide the student floor by floor, 2026-11-07. No migration. Update only.

- Feature A: walls, windows, elevators, rotate, duplicate, copy and paste, layer locks, align and distribute, hallway routes, 2026-11-07. No migration. Update only. Owner to-do: add an assembly point, then check multi-select and a route on a device.

- Requests screen: shows each request on a small map, and Edit position then approve accepts taps, 2026-11-07. No migration. Update only.

- Fix: pins can be selected and removed in the plan editor, 2026-11-07. No migration. Update only.

- Fix: I HEAR IT clears the ring notification, so its sound stops with the app open, 2026-11-07. No migration. Update only.

- Fix: the ring sound stops after I HEAR IT, 2026-11-07. No migration. Update only.

- Fix: long room names wrap, so small rooms keep their label, 2026-11-07. No migration. Update only.

- Map: room names fit their rooms, the view pans and zooms past the first fit, measurements hidden, 2026-11-07. No migration. Update only.

- Feature: Delete this building in the plan editor (Layers panel), 2026-11-06. No migration. Update only.

- Fix: first sign-in no longer repeats consent and password. No migration. Update only.

- Fix: emulators now register for push, 2026-11-06. No migration. Update only.

- MVP features 1-8, 2026-11-06. Migrations 0000-0002. Build 166f93a5 plus update 3ddd8594. Owner to-dos: run admin bootstrap, finish the FCM key, review consent text.
