---
paths:
  - apps/**
  - packages/**
  - '*.json'
  - '*.yaml'
  - '*.config.*'
---

# Stack

Check docs for the installed versions, not memory. Native library changes need a new build; Expo Go is not used.

## Known traps

- Android notification channel sounds are fixed at creation, so channel ids are versioned.
- Android 13+ needs the notification permission at runtime.
- `expo-screen-orientation` needs `orientation: "default"` to unlock one screen.
- Next.js 16+ uses `proxy.ts`, not `middleware.ts`.
- Runtime version policy is `fingerprint` so updates never reach incompatible builds.
- Push on the emulator needs a Google Play system image.
- `google-services.json` is gitignored and given to EAS as a file env var.
- With Reanimated 4, don't add its plugin to `babel.config.js`; `babel-preset-expo` handles it. NativeWind's own preset lines are the only entries there.

## Traps hit

- NativeWind 4.2.7 needs `nodeLinker: hoisted` in `pnpm-workspace.yaml`: Metro can't resolve `react-native-css-interop` under pnpm's isolated linker.
- pnpm 12 rejects packages newer than its `minimumReleaseAge`, and fails on unapproved build scripts. `eas-cli` is a global tool, not a project dependency, for both reasons.
- The Ably key refuses requests with no client identity (error 40161). The API's REST client must set `clientId`.
- Cloudflare's API Tokens permission only exists in the "Create additional tokens" template, not the custom builder.
- Local Android builds overflow Windows' 260-character limit (ninja 1.10 in CMake 3.22 refuses long paths, even with Windows long paths on). `apps/mobile/plugins/with-short-cxx.js` moves native staging folders to `C:/sbx` and selects CMake 3.31.6 on Windows only; that SDK package must be installed. `subst` doesn't work: Node resolves the real path and Gradle sees two roots.
- Hermes rejects Unicode property escapes such as `\p{M}` at startup, and the whole bundle fails. Use explicit ranges in anything `packages/shared` runs on the phone.
- Better Auth's `generateId: 'uuid'` leaves the id to a database default. Our `user.id` has none, so `auth.ts` passes a function instead.
