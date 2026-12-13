CREATE TABLE IF NOT EXISTS "gallery_likes" (
  "submission_id" uuid NOT NULL REFERENCES "gallery_submissions"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "neon_auth"."user"("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("submission_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "gallery_likes_user_idx" ON "gallery_likes" ("user_id");

CREATE TABLE IF NOT EXISTS "gallery_comments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "submission_id" uuid NOT NULL REFERENCES "gallery_submissions"("id") ON DELETE CASCADE,
  "user_id" uuid REFERENCES "neon_auth"."user"("id") ON DELETE SET NULL,
  "author_name" text NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "gallery_comments_submission_idx"
  ON "gallery_comments" ("submission_id", "created_at");
