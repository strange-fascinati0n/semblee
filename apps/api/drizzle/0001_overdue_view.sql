-- Same rule as isOverdue() in packages/shared/src/status.ts: strictly older than one interval.
CREATE VIEW "v_overdue_students" AS
WITH active AS (
  SELECT "id", "started_at" FROM "alert" WHERE "state" = 'active'
),
interval_setting AS (
  SELECT COALESCE((SELECT "checkin_interval_minutes" FROM "setting" WHERE "id" = 1), 5) AS "minutes"
),
latest AS (
  SELECT DISTINCT ON ("user_id") "user_id", "alert_id", "status", "created_at"
  FROM "status_report"
  WHERE "alert_id" IN (SELECT "id" FROM active)
  ORDER BY "user_id", "created_at" DESC
)
SELECT
  s."user_id" AS "student_id",
  s."class_id",
  a."id" AS "alert_id",
  COALESCE(l."created_at", a."started_at") AS "since"
FROM "student_profile" s
JOIN "user" u ON u."id" = s."user_id" AND u."archived_at" IS NULL
CROSS JOIN active a
CROSS JOIN interval_setting i
LEFT JOIN latest l ON l."user_id" = s."user_id"
WHERE (l."status" IS NULL OR l."status" <> 'needs_help')
  AND NOT EXISTS (
    SELECT 1 FROM "attendance" t
    WHERE t."student_id" = s."user_id"
      AND t."status" = 'absent'
      AND t."date" = (now() AT TIME ZONE 'Asia/Manila')::date
  )
  AND NOT EXISTS (
    SELECT 1 FROM "missing_flag" m
    WHERE m."student_id" = s."user_id" AND m."alert_id" = a."id" AND m."found_at" IS NULL
  )
  AND COALESCE(l."created_at", a."started_at") < now() - make_interval(mins => i."minutes");
