import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgSchema,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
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

export type StaffRole = "operations" | "content";

export type ChallengeMode =
  | "challenge"
  | "journey"
  | "weekly_standard"
  | "weekly_difficult";

export type WeeklyTrack = "standard" | "difficult";

// Super-admins are bootstrapped from ADMIN_EMAILS; this table stores scoped staff.
export const adminRolesTable = pgTable("admin_roles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => userInNeonAuth.id, { onDelete: "cascade" }),
  role: text("role").$type<StaffRole>().notNull(),
  grantedBy: uuid("granted_by").references(() => userInNeonAuth.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const productsTable = pgTable(
  "store_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    thumbnailKey: text("thumbnail_key"),
    category: text("category").notNull(),
    modelUrl: text("model_url").notNull(),
    // Closed-mesh volume in cm³, entered/calibrated once per product.
    // Viewer dimensions are still measured from the GLB at runtime.
    volumeCm3: numeric("volume_cm3", { precision: 12, scale: 3 }).notNull(),
    serviceFeeKobo: integer("service_fee_kobo").notNull().default(180000),
    published: boolean("published").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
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
    fulfillmentStatus: text("fulfillment_status")
      .notNull()
      .default("unfulfilled"),
    paystackReference: text("paystack_reference").unique(),
    paymentChannel: text("payment_channel"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    userIdx: index("store_orders_user_idx").on(table.userId),
    referenceIdx: index("store_orders_reference_idx").on(
      table.paystackReference,
    ),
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
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    userIdx: index("store_quote_requests_user_idx").on(table.userId),
  }),
);

// ---------------------------------------------------------------------------
// Modelling challenges, Zero-to-Hero Journey & Automated Weekly Challenges
// ---------------------------------------------------------------------------

export const challengesTable = pgTable(
  "modelling_challenges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    drawingSvgKey: text("drawing_svg_key"),
    difficulty: text("difficulty").notNull().default("beginner"),
    // "challenge" (standalone), "journey" (Zero to Hero), "weekly_standard", "weekly_difficult"
    mode: text("mode").$type<ChallengeMode>().notNull().default("challenge"),
    journeyLevel: integer("journey_level"),
    skillFocus: text("skill_focus"),
    drawingNumber: text("drawing_number"),
    sourcePack: text("source_pack"),
    material: text("material").notNull(),
    // Fixed per challenge so the target mass is unambiguous: mass = volume x density.
    densityGCm3: numeric("density_g_cm3", { precision: 8, scale: 4 }).notNull(),
    targetMassG: numeric("target_mass_g", {
      precision: 12,
      scale: 3,
    }).notNull(),
    // True once targetMassG has been calibrated from a reference STL (or manually verified).
    calibrated: boolean("calibrated").notNull().default(false),
    tolerancePct: numeric("tolerance_pct", { precision: 5, scale: 2 })
      .notNull()
      .default("2.00"),
    // When true, each attempt gets a target within +/- randomisePct of targetMassG.
    randomiseTarget: boolean("randomise_target").notNull().default(false),
    randomisePct: integer("randomise_pct").notNull().default(10),
    isActive: boolean("is_active").notNull().default(true),
    lastScheduledAt: timestamp("last_scheduled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    activeIdx: index("modelling_challenges_active_idx").on(table.isActive),
    modeIdx: index("modelling_challenges_mode_idx").on(
      table.mode,
      table.calibrated,
      table.lastScheduledAt,
    ),
    journeyLevelIdx: uniqueIndex("modelling_challenges_journey_level_idx").on(
      table.journeyLevel,
    ),
  }),
);

export const attemptsTable = pgTable(
  "modelling_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challengesTable.id, { onDelete: "cascade" }),
    // Exactly one of userId / guestToken is set.
    userId: uuid("user_id").references(() => userInNeonAuth.id, {
      onDelete: "set null",
    }),
    guestToken: text("guest_token"),
    displayName: text("display_name").notNull(),
    sessionCode: text("session_code").notNull(),
    targetMassG: numeric("target_mass_g", {
      precision: 12,
      scale: 3,
    }).notNull(),
    // pending -> active -> submitted -> verified | rejected | flagged
    status: text("status").notNull().default("pending"),
    // Every timestamp below is set by the server, never by the client.
    startedAt: timestamp("started_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    elapsedMs: integer("elapsed_ms"),
    // SHA-256 the client commits to at Submit; the uploaded STL must match it,
    // so nothing can be edited after the clock stops.
    committedModelHash: text("committed_model_hash"),
    modelFileHash: text("model_file_hash"),
    submittedMassG: numeric("submitted_mass_g", { precision: 12, scale: 3 }),
    massErrorPct: numeric("mass_error_pct", { precision: 8, scale: 3 }),
    massValid: boolean("mass_valid").notNull().default(false),
    videoPrefix: text("video_prefix"),
    flags: jsonb("flags")
      .$type<{ type: string; at: string; detail?: string }[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    reviewStatus: text("review_status").notNull().default("none"),
    reviewedBy: uuid("reviewed_by").references(() => userInNeonAuth.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    boardIdx: index("modelling_attempts_board_idx").on(
      table.challengeId,
      table.status,
      table.elapsedMs,
    ),
    userIdx: index("modelling_attempts_user_idx").on(table.userId),
    guestIdx: index("modelling_attempts_guest_idx").on(table.guestToken),
  }),
);

export const attemptChunksTable = pgTable(
  "modelling_attempt_chunks",
  {
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => attemptsTable.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    size: integer("size").notNull(),
    contentType: text("content_type").notNull().default("video/webm"),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.attemptId, table.chunkIndex] }),
  }),
);

// ---------------------------------------------------------------------------
// Zero-to-Hero Journey progress & daily streaks
// ---------------------------------------------------------------------------

export const journeyProgressTable = pgTable(
  "journey_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => userInNeonAuth.id, { onDelete: "cascade" }),
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challengesTable.id, { onDelete: "cascade" }),
    level: integer("level").notNull(),
    // "watertight_only" (flexible validation) | "mass_verified" (calibrated target mass)
    validationMode: text("validation_mode").notNull().default("watertight_only"),
    submittedMassG: numeric("submitted_mass_g", { precision: 12, scale: 3 }),
    volumeCm3: numeric("volume_cm3", { precision: 12, scale: 3 }),
    modelFileHash: text("model_file_hash"),
    completedAt: timestamp("completed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.challengeId] }),
    userLevelIdx: index("journey_progress_user_level_idx").on(
      table.userId,
      table.level,
    ),
  }),
);

export const userStreaksTable = pgTable("user_streaks", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => userInNeonAuth.id, { onDelete: "cascade" }),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  // UTC calendar date string "YYYY-MM-DD" of most recent verified activity.
  lastActivityDate: text("last_activity_date"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ---------------------------------------------------------------------------
// Automated weekly challenge cycles & monthly global leaderboard rollup
// ---------------------------------------------------------------------------

export const weeklyCyclesTable = pgTable(
  "weekly_cycles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // ISO week key e.g. "2026-W52"
    weekKey: text("week_key").notNull(),
    // Calendar month key e.g. "2026-12" used for end-of-month global rollup
    monthKey: text("month_key").notNull(),
    track: text("track").$type<WeeklyTrack>().notNull(),
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challengesTable.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    // "active" | "closed"
    status: text("status").notNull().default("active"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    weekTrackUniq: uniqueIndex("weekly_cycles_week_track_idx").on(
      table.weekKey,
      table.track,
    ),
    statusEndsIdx: index("weekly_cycles_status_ends_idx").on(
      table.status,
      table.endsAt,
    ),
  }),
);

export const weeklyPointAwardsTable = pgTable(
  "weekly_point_awards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => weeklyCyclesTable.id, { onDelete: "cascade" }),
    weekKey: text("week_key").notNull(),
    monthKey: text("month_key").notNull(),
    track: text("track").$type<WeeklyTrack>().notNull(),
    participantKey: text("participant_key").notNull(),
    userId: uuid("user_id").references(() => userInNeonAuth.id, {
      onDelete: "set null",
    }),
    displayName: text("display_name").notNull(),
    isGuest: boolean("is_guest").notNull().default(false),
    rank: integer("rank").notNull(),
    points: integer("points").notNull(),
    elapsedMs: integer("elapsed_ms").notNull(),
    // Held as false during the month and flipped to true at month-end rollup.
    releasedToGlobal: boolean("released_to_global").notNull().default(false),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    cycleParticipantUniq: uniqueIndex(
      "weekly_point_awards_cycle_participant_idx",
    ).on(table.cycleId, table.participantKey),
    monthReleaseIdx: index("weekly_point_awards_month_release_idx").on(
      table.monthKey,
      table.releasedToGlobal,
    ),
  }),
);

// ---------------------------------------------------------------------------
// Community gallery (monthly themes + member submissions)
// ---------------------------------------------------------------------------

export const galleryThemesTable = pgTable(
  "gallery_themes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    // One theme per calendar month, "YYYY-MM". Drives grouping and ordering.
    monthKey: text("month_key").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    // Members can only submit while this is true; the archive stays public either way.
    submissionsOpen: boolean("submissions_open").notNull().default(true),
    thumbnailKey: text("thumbnail_key"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    monthIdx: index("gallery_themes_month_idx").on(table.monthKey),
  }),
);

export const gallerySubmissionsTable = pgTable(
  "gallery_submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    themeId: uuid("theme_id")
      .notNull()
      .references(() => galleryThemesTable.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => userInNeonAuth.id, {
      onDelete: "set null",
    }),
    // Snapshot of the creator's name at submit time so the archive survives account deletion.
    creatorName: text("creator_name").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    tools: text("tools").notNull().default(""),
    tags: jsonb("tags")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    // R2 object keys under gallery/<userId>/. First image is the cover.
    imageKeys: jsonb("image_keys").$type<string[]>().notNull(),
    modelKey: text("model_key"),
    modelFormat: text("model_format"), // "stl" | "glb"
    // pending -> published | rejected
    status: text("status").notNull().default("pending"),
    featured: boolean("featured").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => ({
    themeStatusIdx: index("gallery_submissions_theme_status_idx").on(
      table.themeId,
      table.status,
    ),
    userIdx: index("gallery_submissions_user_idx").on(table.userId),
  }),
);

export const galleryLikesTable = pgTable(
  "gallery_likes",
  {
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => gallerySubmissionsTable.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => userInNeonAuth.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.submissionId, table.userId] }),
    userIdx: index("gallery_likes_user_idx").on(table.userId),
  }),
);

export const galleryCommentsTable = pgTable(
  "gallery_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => gallerySubmissionsTable.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references(
      (): AnyPgColumn => galleryCommentsTable.id,
      { onDelete: "cascade" },
    ),
    userId: uuid("user_id").references(() => userInNeonAuth.id, {
      onDelete: "set null",
    }),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    submissionIdx: index("gallery_comments_submission_idx").on(
      table.submissionId,
      table.createdAt,
    ),
    parentIdx: index("gallery_comments_parent_idx").on(table.parentId),
  }),
);
