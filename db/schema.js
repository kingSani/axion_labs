"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quoteRequestsTable = exports.ordersTable = exports.productsTable = exports.userInNeonAuth = void 0;
var pg_core_1 = require("drizzle-orm/pg-core");
// Neon Managed Auth owns this schema. We only reference its user table;
// never create or migrate the neon_auth schema from this application.
var neonAuth = (0, pg_core_1.pgSchema)("neon_auth");
exports.userInNeonAuth = neonAuth.table("user", {
    id: (0, pg_core_1.uuid)("id").primaryKey(),
    name: (0, pg_core_1.text)("name").notNull(),
    email: (0, pg_core_1.text)("email").notNull(),
});
exports.productsTable = (0, pg_core_1.pgTable)("store_products", {
    id: (0, pg_core_1.uuid)("id").defaultRandom().primaryKey(),
    slug: (0, pg_core_1.text)("slug").notNull().unique(),
    title: (0, pg_core_1.text)("title").notNull(),
    description: (0, pg_core_1.text)("description").notNull(),
    category: (0, pg_core_1.text)("category").notNull(),
    modelUrl: (0, pg_core_1.text)("model_url").notNull(),
    // Closed-mesh volume in cm³, entered/calibrated once per product.
    // Viewer dimensions are still measured from the GLB at runtime.
    volumeCm3: (0, pg_core_1.numeric)("volume_cm3", { precision: 12, scale: 3 }).notNull(),
    serviceFeeKobo: (0, pg_core_1.integer)("service_fee_kobo").notNull().default(180000),
    published: (0, pg_core_1.boolean)("published").notNull().default(true),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
}, function (table) { return ({
    publishedIdx: (0, pg_core_1.index)("store_products_published_idx").on(table.published),
    categoryIdx: (0, pg_core_1.index)("store_products_category_idx").on(table.category),
}); });
exports.ordersTable = (0, pg_core_1.pgTable)("store_orders", {
    id: (0, pg_core_1.uuid)("id").defaultRandom().primaryKey(),
    userId: (0, pg_core_1.uuid)("user_id")
        .notNull()
        .references(function () { return exports.userInNeonAuth.id; }, { onDelete: "restrict" }),
    productId: (0, pg_core_1.uuid)("product_id")
        .notNull()
        .references(function () { return exports.productsTable.id; }, { onDelete: "restrict" }),
    quantity: (0, pg_core_1.integer)("quantity").notNull(),
    material: (0, pg_core_1.text)("material").notNull(),
    color: (0, pg_core_1.text)("color").notNull(),
    scalePercent: (0, pg_core_1.integer)("scale_percent").notNull().default(100),
    estimatedWeightGrams: (0, pg_core_1.numeric)("estimated_weight_grams", {
        precision: 12,
        scale: 2,
    }).notNull(),
    unitPriceKobo: (0, pg_core_1.integer)("unit_price_kobo").notNull(),
    totalKobo: (0, pg_core_1.integer)("total_kobo").notNull(),
    modificationNotes: (0, pg_core_1.text)("modification_notes"),
    status: (0, pg_core_1.text)("status").notNull().default("awaiting_payment"),
    paystackReference: (0, pg_core_1.text)("paystack_reference").unique(),
    paymentChannel: (0, pg_core_1.text)("payment_channel"),
    paidAt: (0, pg_core_1.timestamp)("paid_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
}, function (table) { return ({
    userIdx: (0, pg_core_1.index)("store_orders_user_idx").on(table.userId),
    referenceIdx: (0, pg_core_1.index)("store_orders_reference_idx").on(table.paystackReference),
}); });
exports.quoteRequestsTable = (0, pg_core_1.pgTable)("store_quote_requests", {
    id: (0, pg_core_1.uuid)("id").defaultRandom().primaryKey(),
    userId: (0, pg_core_1.uuid)("user_id")
        .notNull()
        .references(function () { return exports.userInNeonAuth.id; }, { onDelete: "restrict" }),
    productId: (0, pg_core_1.uuid)("product_id")
        .notNull()
        .references(function () { return exports.productsTable.id; }, { onDelete: "restrict" }),
    quantity: (0, pg_core_1.integer)("quantity").notNull().default(1),
    material: (0, pg_core_1.text)("material").notNull(),
    color: (0, pg_core_1.text)("color").notNull(),
    scalePercent: (0, pg_core_1.integer)("scale_percent").notNull().default(100),
    request: (0, pg_core_1.text)("request").notNull(),
    status: (0, pg_core_1.text)("status").notNull().default("pending"),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).defaultNow().notNull(),
}, function (table) { return ({
    userIdx: (0, pg_core_1.index)("store_quote_requests_user_idx").on(table.userId),
}); });
