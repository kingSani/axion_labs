CREATE TABLE "gallery_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"theme_id" uuid NOT NULL,
	"user_id" uuid,
	"creator_name" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"tools" text DEFAULT '' NOT NULL,
	"tags" jsonb DEFAULT '[]' NOT NULL,
	"image_keys" jsonb NOT NULL,
	"model_key" text,
	"model_format" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "gallery_themes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL UNIQUE,
	"month_key" text NOT NULL UNIQUE,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"submissions_open" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "gallery_submissions_theme_status_idx" ON "gallery_submissions" ("theme_id","status");--> statement-breakpoint
CREATE INDEX "gallery_submissions_user_idx" ON "gallery_submissions" ("user_id");--> statement-breakpoint
CREATE INDEX "gallery_themes_month_idx" ON "gallery_themes" ("month_key");--> statement-breakpoint
ALTER TABLE "gallery_submissions" ADD CONSTRAINT "gallery_submissions_theme_id_gallery_themes_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "gallery_themes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "gallery_submissions" ADD CONSTRAINT "gallery_submissions_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "neon_auth"."user"("id") ON DELETE SET NULL;