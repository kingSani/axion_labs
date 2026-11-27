-- Neon Managed Auth creates and owns the neon_auth schema.
-- This migration only creates Axion Labs application tables in public.

CREATE TABLE IF NOT EXISTS "store_products" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "title" text NOT NULL,
  "description" text NOT NULL,
  "category" text NOT NULL,
  "model_url" text NOT NULL,
  "volume_cm3" numeric(12, 3) NOT NULL,
  "service_fee_kobo" integer DEFAULT 180000 NOT NULL,
  "published" boolean DEFAULT true NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "store_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "neon_auth"."user"("id") ON DELETE RESTRICT,
  "product_id" uuid NOT NULL REFERENCES "store_products"("id") ON DELETE RESTRICT,
  "quantity" integer NOT NULL,
  "material" text NOT NULL,
  "color" text NOT NULL,
  "scale_percent" integer DEFAULT 100 NOT NULL,
  "estimated_weight_grams" numeric(12, 2) NOT NULL,
  "unit_price_kobo" integer NOT NULL,
  "total_kobo" integer NOT NULL,
  "modification_notes" text,
  "status" text DEFAULT 'awaiting_payment' NOT NULL,
  "paystack_reference" text UNIQUE,
  "payment_channel" text,
  "paid_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "store_quote_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "neon_auth"."user"("id") ON DELETE RESTRICT,
  "product_id" uuid NOT NULL REFERENCES "store_products"("id") ON DELETE RESTRICT,
  "quantity" integer DEFAULT 1 NOT NULL,
  "material" text NOT NULL,
  "color" text NOT NULL,
  "scale_percent" integer DEFAULT 100 NOT NULL,
  "request" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "store_products_published_idx" ON "store_products" ("published");
CREATE INDEX IF NOT EXISTS "store_products_category_idx" ON "store_products" ("category");
CREATE INDEX IF NOT EXISTS "store_orders_user_idx" ON "store_orders" ("user_id");
CREATE INDEX IF NOT EXISTS "store_orders_reference_idx" ON "store_orders" ("paystack_reference");
CREATE INDEX IF NOT EXISTS "store_quote_requests_user_idx" ON "store_quote_requests" ("user_id");
