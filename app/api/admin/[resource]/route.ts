import { count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  adminRolesTable,
  attemptsTable,
  attemptChunksTable,
  challengesTable,
  gallerySubmissionsTable,
  galleryThemesTable,
  ordersTable,
  productsTable,
  quoteRequestsTable,
  userInNeonAuth,
} from "@/db/schema";
import { canAccessAdmin, getAdminActor, getStaffRole } from "@/lib/admin/access";
import {
  challengeSchema,
  productSchema,
  staffRoleSchema,
  themeSchema,
} from "@/lib/admin/validation";
import { publicUrl } from "@/lib/gallery/keys";

type Params = { params: Promise<{ resource: string }> };

const scopes: Record<string, "operations" | "content" | "team"> = {
  orders: "operations",
  transactions: "operations",
  quotes: "operations",
  products: "content",
  challenges: "content",
  themes: "content",
  gallery: "content",
  attempts: "content",
  team: "team",
};

async function authorized(resource: string) {
  const actor = await getAdminActor();
  const scope = scopes[resource];
  return actor && scope && canAccessAdmin(actor, scope) ? actor : null;
}

const badRequest = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

const PAGE_SIZE = 20;

export async function GET(request: Request, context: Params) {
  const { resource } = await context.params;
  if (!scopes[resource]) return badRequest("Unknown admin section.", 404);
  if (!(await authorized(resource))) return badRequest("Admin access required.", 403);

  const page = Math.max(1, Math.floor(Number(new URL(request.url).searchParams.get("page"))) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const paged = (items: unknown[], total: number) =>
    NextResponse.json(items, { headers: { "X-Total-Count": String(total), "X-Page-Size": String(PAGE_SIZE) } });

  if (resource === "products") {
    return NextResponse.json(await db.select().from(productsTable).orderBy(desc(productsTable.updatedAt)).limit(250));
  }
  if (resource === "challenges") {
    return NextResponse.json(await db.select().from(challengesTable).orderBy(desc(challengesTable.createdAt)).limit(250));
  }
  if (resource === "themes") {
    return NextResponse.json(await db.select().from(galleryThemesTable).orderBy(desc(galleryThemesTable.monthKey)).limit(250));
  }
  if (resource === "orders") {
    const rows = await db
      .select({ order: ordersTable, productTitle: productsTable.title, customerName: userInNeonAuth.name, customerEmail: userInNeonAuth.email })
      .from(ordersTable)
      .leftJoin(productsTable, eq(ordersTable.productId, productsTable.id))
      .leftJoin(userInNeonAuth, eq(ordersTable.userId, userInNeonAuth.id))
      .orderBy(desc(ordersTable.createdAt))
      .limit(250);
    return NextResponse.json(rows.map(({ order, ...details }) => ({ ...order, ...details })));
  }
  if (resource === "transactions") {
    const rows = await db
      .select({ order: ordersTable, productTitle: productsTable.title, customerName: userInNeonAuth.name, customerEmail: userInNeonAuth.email })
      .from(ordersTable)
      .leftJoin(productsTable, eq(ordersTable.productId, productsTable.id))
      .leftJoin(userInNeonAuth, eq(ordersTable.userId, userInNeonAuth.id))
      .where(isNotNull(ordersTable.paystackReference))
      .orderBy(desc(ordersTable.paidAt), desc(ordersTable.createdAt))
      .limit(250);
    return NextResponse.json(rows.map(({ order, ...details }) => ({ ...order, ...details })));
  }
  if (resource === "quotes") {
    const rows = await db
      .select({ quote: quoteRequestsTable, productTitle: productsTable.title, customerName: userInNeonAuth.name, customerEmail: userInNeonAuth.email })
      .from(quoteRequestsTable)
      .leftJoin(productsTable, eq(quoteRequestsTable.productId, productsTable.id))
      .leftJoin(userInNeonAuth, eq(quoteRequestsTable.userId, userInNeonAuth.id))
      .orderBy(desc(quoteRequestsTable.createdAt))
      .limit(250);
    return NextResponse.json(rows.map(({ quote, ...details }) => ({ ...quote, ...details })));
  }
  if (resource === "gallery") {
    const rows = await db
      .select({ submission: gallerySubmissionsTable, themeTitle: galleryThemesTable.title, customerName: userInNeonAuth.name, customerEmail: userInNeonAuth.email })
      .from(gallerySubmissionsTable)
      .leftJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
      .leftJoin(userInNeonAuth, eq(gallerySubmissionsTable.userId, userInNeonAuth.id))
      .orderBy(desc(gallerySubmissionsTable.createdAt), desc(gallerySubmissionsTable.id))
      .limit(PAGE_SIZE)
      .offset(offset);
    const [{ total }] = await db.select({ total: count() }).from(gallerySubmissionsTable);
    return paged(rows.map(({ submission, ...details }) => ({
      ...submission,
      ...details,
      imageUrls: submission.imageKeys.map(publicUrl),
      modelUrl: submission.modelKey ? publicUrl(submission.modelKey) : null,
    })), total);
  }
  if (resource === "attempts") {
    const rows = await db
      .select({ attempt: attemptsTable, challengeTitle: challengesTable.title, challengeSlug: challengesTable.slug })
      .from(attemptsTable)
      .leftJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(eq(attemptsTable.status, "verified"))
      .orderBy(desc(attemptsTable.submittedAt), desc(attemptsTable.id))
      .limit(PAGE_SIZE)
      .offset(offset);
    const [{ total }] = await db.select({ total: count() }).from(attemptsTable)
      .where(eq(attemptsTable.status, "verified"));
    const ids = rows.map(({ attempt }) => attempt.id);
    const chunkCounts = ids.length
      ? await db.select({ attemptId: attemptChunksTable.attemptId, total: count() })
          .from(attemptChunksTable)
          .where(inArray(attemptChunksTable.attemptId, ids))
          .groupBy(attemptChunksTable.attemptId)
      : [];
    const countById = new Map(chunkCounts.map((item) => [item.attemptId, item.total]));
    return paged(rows.map(({ attempt, ...details }) => ({
      ...attempt,
      ...details,
      chunkCount: countById.get(attempt.id) ?? 0,
    })), total);
  }
  if (resource === "team") {
    const rows = await db
      .select({ userId: adminRolesTable.userId, email: userInNeonAuth.email, name: userInNeonAuth.name, role: adminRolesTable.role, createdAt: adminRolesTable.createdAt })
      .from(adminRolesTable)
      .innerJoin(userInNeonAuth, eq(adminRolesTable.userId, userInNeonAuth.id))
      .orderBy(desc(adminRolesTable.createdAt));
    return NextResponse.json(rows);
  }

  return badRequest("Unknown admin section.", 404);
}

export async function POST(request: Request, context: Params) {
  const { resource } = await context.params;
  if (!scopes[resource]) return badRequest("Unknown admin section.", 404);
  const actor = await authorized(resource);
  if (!actor) return badRequest("Admin access required.", 403);
  const body = await request.json().catch(() => null);

  if (resource === "products") {
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) return badRequest("Check the product fields.");
    const [created] = await db.insert(productsTable).values({
      ...parsed.data,
      volumeCm3: parsed.data.volumeCm3.toFixed(3),
    }).returning();
    return NextResponse.json(created, { status: 201 });
  }
  if (resource === "challenges") {
    const parsed = challengeSchema.safeParse(body);
    if (!parsed.success) return badRequest("Check the challenge fields.");
    const [created] = await db.insert(challengesTable).values({
      ...parsed.data,
      densityGCm3: parsed.data.densityGCm3.toFixed(4),
      targetMassG: parsed.data.targetMassG.toFixed(3),
      tolerancePct: parsed.data.tolerancePct.toFixed(2),
    }).returning();
    revalidatePath("/challenges");
    revalidatePath("/challenges/[slug]", "page");
    return NextResponse.json(created, { status: 201 });
  }
  if (resource === "themes") {
    const parsed = themeSchema.safeParse(body);
    if (!parsed.success) return badRequest("Check the theme fields.");
    const [created] = await db.insert(galleryThemesTable).values(parsed.data).returning();
    return NextResponse.json(created, { status: 201 });
  }
  if (resource === "team" && actor.role === "admin") {
    const parsed = staffRoleSchema.safeParse(body);
    if (!parsed.success) return badRequest("Enter a valid email and staff role.");
    const email = parsed.data.email.toLowerCase();
    const [user] = await db.select({ id: userInNeonAuth.id, email: userInNeonAuth.email })
      .from(userInNeonAuth)
      .where(sql`lower(${userInNeonAuth.email}) = ${email}`)
      .limit(1);
    if (!user) return badRequest("That email does not have an Axion account yet.", 404);
    if ((await getStaffRole(user.id, user.email.toLowerCase())) === "admin") {
      return badRequest("Full admins are managed through the server allowlist.", 409);
    }
    const [created] = await db.insert(adminRolesTable).values({
      userId: user.id,
      role: parsed.data.role,
      grantedBy: actor.userId,
    }).onConflictDoUpdate({
      target: adminRolesTable.userId,
      set: { role: parsed.data.role, grantedBy: actor.userId, updatedAt: new Date() },
    }).returning();
    return NextResponse.json(created, { status: 201 });
  }

  return badRequest("Create is not available for this section.", 405);
}
