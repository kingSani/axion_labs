ALTER TABLE "gallery_comments"
  ADD COLUMN IF NOT EXISTS "parent_id" uuid
  REFERENCES "gallery_comments"("id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "gallery_comments_parent_idx"
  ON "gallery_comments" ("parent_id");
