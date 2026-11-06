---
paths:
  - apps/api/src/**
  - apps/mobile/src/lib/**
---

# Security

- Every protected route calls `requireUser()`, `requirePermission(action)` and, for class data, `requireClassAccess(classId)`. The app hides what `can()` denies; the API enforces it.
- Validate every body, query and response with Zod.
- Uploads: JPEG/PNG only, ≤10 MB, key `plan/<uuid>.<ext>`, never a user-supplied path. Buckets stay private; presigned URLs are short-lived and for signed-in users only.
- Minors' data: minimum fields. Locations, emergency contacts, notes and history stay class-gated. Summary names and status chips are the only cross-class data.
- Each admin view of an emergency contact writes to `audit_log` (who, whose card, when, no content), and only during an active alert.
- No secrets or personal data in logs, push payloads or realtime messages. Public errors stay generic.
- Sessions live only in `expo-secure-store`. Nothing secret in `EXPO_PUBLIC_` vars.
