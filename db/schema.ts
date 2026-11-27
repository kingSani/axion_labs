import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Neon Managed Auth owns this schema. We only reference its user table;
// never create or migrate the neon_auth schema from this application.
const neonAuth = pgSchema("neon_auth");

export const userInNeonAuth = neonAuth.table("user", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
});

export const productsTable = pgTable(
  "store_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    modelUrl: text("model_url").notNull(),
    // Closed-mesh volume in cm³, entered/calibrated once per product.
    // Viewer dimensions are still measured from the GLB at runtime.
    volumeCm3: numeric("volume_cm3", { precision: 12, scale: 3 }).notNull(),
    serviceFeeKobo: integer("service_fee_kobo").notNull().default(180000),
    published: boolean("published").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    publishedIdx: index("store_products_published_idx").on(table.published),
    categoryIdx: index("store_products_category_idx").on(table.category),
  }),
);

export const ordersTable = pgTable(
  "store_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => userInNeonAuth.id, { onDelete: "restrict" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => productsTable.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    material: text("material").notNull(),
    color: text("color").notNull(),
    scalePercent: integer("scale_percent").notNull().default(100),
    estimatedWeightGrams: numeric("estimated_weight_grams", {
      precision: 12,
      scale: 2,
    }).notNull(),
    unitPriceKobo: integer("unit_price_kobo").notNull(),
    totalKobo: integer("total_kobo").notNull(),
    modificationNotes: text("modification_notes"),
    status: text("status").notNull().default("awaiting_payment"),
    paystackReference: text("paystack_reference").unique(),
    paymentChannel: text("payment_channel"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    userIdx: index("store_orders_user_idx").on(table.userId),
    referenceIdx: index("store_orders_reference_idx").on(table.paystackReference),
  }),
);

export const quoteRequestsTable = pgTable(
  "store_quote_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => userInNeonAuth.id, { onDelete: "restrict" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => productsTable.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull().default(1),
    material: text("material").notNull(),
    color: text("color").notNull(),
    scalePercent: integer("scale_percent").notNull().default(100),
    request: text("request").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index("store_quote_requests_user_idx").on(table.userId),
  }),
);
