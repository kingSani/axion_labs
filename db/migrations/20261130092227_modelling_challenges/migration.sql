CREATE TABLE "modelling_attempt_chunks" (
	"attempt_id" uuid,
	"chunk_index" integer,
	"size" integer NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "modelling_attempt_chunks_pkey" PRIMARY KEY("attempt_id","chunk_index")
);
--> statement-breakpoint
CREATE TABLE "modelling_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"challenge_id" uuid NOT NULL,
	"user_id" uuid,
	"guest_token" text,
	"display_name" text NOT NULL,
	"session_code" text NOT NULL,
	"target_mass_g" numeric(12,3) NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"started_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"elapsed_ms" integer,
	"committed_model_hash" text,
	"model_file_hash" text,
	"submitted_mass_g" numeric(12,3),
	"mass_error_pct" numeric(8,3),
	"mass_valid" boolean DEFAULT false NOT NULL,
	"video_prefix" text,
	"flags" jsonb DEFAULT '[]' NOT NULL,
	"review_status" text DEFAULT 'none' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modelling_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL UNIQUE,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"difficulty" text DEFAULT 'beginner' NOT NULL,
	"material" text NOT NULL,
	"density_g_cm3" numeric(8,4) NOT NULL,
	"target_mass_g" numeric(12,3) NOT NULL,
	"tolerance_pct" numeric(5,2) DEFAULT '2.00' NOT NULL,
	"randomise_target" boolean DEFAULT false NOT NULL,
	"randomise_pct" integer DEFAULT 10 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "modelling_attempts_board_idx" ON "modelling_attempts" ("challenge_id","status","elapsed_ms");--> statement-breakpoint
CREATE INDEX "modelling_attempts_user_idx" ON "modelling_attempts" ("user_id");--> statement-breakpoint
CREATE INDEX "modelling_attempts_guest_idx" ON "modelling_attempts" ("guest_token");--> statement-breakpoint
CREATE INDEX "modelling_challenges_active_idx" ON "modelling_challenges" ("is_active");--> statement-breakpoint
ALTER TABLE "modelling_attempt_chunks" ADD CONSTRAINT "modelling_attempt_chunks_attempt_id_modelling_attempts_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "modelling_attempts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "modelling_attempts" ADD CONSTRAINT "modelling_attempts_challenge_id_modelling_challenges_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "modelling_challenges"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "modelling_attempts" ADD CONSTRAINT "modelling_attempts_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "neon_auth"."user"("id") ON DELETE SET NULL;