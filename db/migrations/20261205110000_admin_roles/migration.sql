-- Scoped staff roles for the Axion admin console.
CREATE TABLE IF NOT EXISTS "admin_roles" (
  "user_id" uuid PRIMARY KEY REFERENCES "neon_auth"."user"("id") ON DELETE CASCADE,
  "role" text NOT NULL CHECK ("role" IN ('operations', 'content')),
  "granted_by" uuid REFERENCES "neon_auth"."user"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

-- Preserve the upload MIME type so admin video playback can reconstruct chunks.
ALTER TABLE "modelling_attempt_chunks"
  ADD COLUMN IF NOT EXISTS "content_type" text NOT NULL DEFAULT 'video/webm';

-- Keep Paystack payment status immutable while staff manage order fulfillment.
ALTER TABLE "store_orders"
  ADD COLUMN IF NOT EXISTS "fulfillment_status" text NOT NULL DEFAULT 'unfulfilled';

ALTER TABLE "modelling_attempts"
  ADD COLUMN IF NOT EXISTS "reviewed_by" uuid REFERENCES "neon_auth"."user"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "reviewed_at" timestamptz;
