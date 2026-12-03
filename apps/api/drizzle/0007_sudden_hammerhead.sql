CREATE TABLE "hazard_report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" text NOT NULL,
	"class_id" uuid,
	"type" text NOT NULL,
	"building_id" text,
	"level_id" text,
	"where" text NOT NULL,
	"note" text,
	"status" text DEFAULT 'new' NOT NULL,
	"close_reason" text,
	"review_note" text,
	"seen_at" timestamp with time zone,
	"seen_by" text,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"alert_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"school_id" uuid DEFAULT '5c1f0a6e-7d1b-4a8e-9f3c-2b6d4e8a1c01' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "hazard_report" ADD CONSTRAINT "hazard_report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hazard_report" ADD CONSTRAINT "hazard_report_class_id_class_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."class"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hazard_report" ADD CONSTRAINT "hazard_report_seen_by_user_id_fk" FOREIGN KEY ("seen_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hazard_report" ADD CONSTRAINT "hazard_report_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hazard_report" ADD CONSTRAINT "hazard_report_alert_id_alert_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."alert"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hazard_report" ADD CONSTRAINT "hazard_report_school_id_school_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."school"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hazard_school_status_idx" ON "hazard_report" USING btree ("school_id","status","created_at");--> statement-breakpoint
CREATE INDEX "hazard_reporter_idx" ON "hazard_report" USING btree ("reporter_id","created_at");--> statement-breakpoint
CREATE INDEX "hazard_alert_idx" ON "hazard_report" USING btree ("alert_id");