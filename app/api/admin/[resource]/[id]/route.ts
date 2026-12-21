import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after, NextResponse } from "next/server";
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
} from "@/db/schema";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import {
  attemptReviewSchema,
  challengeSchema,
  galleryUpdateSchema,
  orderUpdateSchema,
  productSchema,
  quoteUpdateSchema,
  themeSchema,
} from "@/lib/admin/validation";
import {
  notifyChallengeReviewed,
  notifyGalleryModerated,
} from "@/lib/email/notifications";
import { isUuid } from "@/lib/gallery/keys";
import { chunkKey, deleteObject } from "@/lib/storage-r2";

type Params = { params: Promise<{ resource: string; id: string }> };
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
const response = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

async function access(resource: string) {
  const actor = await getAdminActor();
  const scope = scopes[resource];
  return actor && scope && canAccessAdmin(actor, scope) ? actor : null;
}

export async function PATCH(request: Request, context: Params) {
  const { resource, id } = await context.params;
  if (!scopes[resource]) return response("Unknown admin section.", 404);
  const actor = await access(resource);
  if (!actor) return response("Admin access required.", 403);
  if (!isUuid(id)) return response("Record not found.", 404);
  const body = await request.json().catch(() => null);

  if (resource === "products") {
    const parsed = productSchema.partial().safeParse(body);
    if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return response("Check the product fields.");
    const data = parsed.data;
    const { volumeCm3, ...rest } = data;
    const [updated] = await db.update(productsTable).set({
      ...rest,
      ...(volumeCm3 === undefined ? {} : { volumeCm3: volumeCm3.toFixed(3) }),
      updatedAt: new Date(),
    }).where(eq(productsTable.id, id)).returning();
    return updated ? NextResponse.json(updated) : response("Product not found.", 404);
  }
  if (resource === "challenges") {
    const parsed = challengeSchema.partial().safeParse(body);
    if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return response("Check the challenge fields.");
    const data = parsed.data;
    const { densityGCm3, targetMassG, tolerancePct, ...rest } = data;
    const [updated] = await db.update(challengesTable).set({
      ...rest,
      ...(densityGCm3 === undefined ? {} : { densityGCm3: densityGCm3.toFixed(4) }),
      ...(targetMassG === undefined ? {} : { targetMassG: targetMassG.toFixed(3) }),
      ...(tolerancePct === undefined ? {} : { tolerancePct: tolerancePct.toFixed(2) }),
    }).where(eq(challengesTable.id, id)).returning();
    if (updated) {
      revalidatePath("/challenges");
      revalidatePath("/challenges/[slug]", "page");
    }
    return updated ? NextResponse.json(updated) : response("Challenge not found.", 404);
  }
  if (resource === "themes") {
    const parsed = themeSchema.partial().safeParse(body);
    if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return response("Check the theme fields.");
    const [updated] = await db.update(galleryThemesTable).set(parsed.data).where(eq(galleryThemesTable.id, id)).returning();
    return updated ? NextResponse.json(updated) : response("Theme not found.", 404);
  }
  if (resource === "orders") {
    const parsed = orderUpdateSchema.safeParse(body);
    if (!parsed.success) return response("Check the order fields.");
    const [updated] = await db.update(ordersTable).set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(ordersTable.id, id)).returning();
    return updated ? NextResponse.json(updated) : response("Order not found.", 404);
  }
  if (resource === "quotes") {
    const parsed = quoteUpdateSchema.safeParse(body);
    if (!parsed.success) return response("Choose a valid quote status.");
    const [updated] = await db.update(quoteRequestsTable).set(parsed.data)
      .where(eq(quoteRequestsTable.id, id)).returning();
    return updated ? NextResponse.json(updated) : response("Quote request not found.", 404);
  }
  if (resource === "gallery") {
    const parsed = galleryUpdateSchema.safeParse(body);
    if (!parsed.success) return response("Choose a valid moderation action.");
    const [existing] = await db
      .select({ status: gallerySubmissionsTable.status })
      .from(gallerySubmissionsTable)
      .where(eq(gallerySubmissionsTable.id, id))
      .limit(1);
    if (!existing) return response("Submission not found.", 404);

    const [updated] = await db.update(gallerySubmissionsTable).set({
      ...(parsed.data.status === undefined ? {} : {
        status: parsed.data.status,
        publishedAt: parsed.data.status === "published" ? new Date() : null,
      }),
      ...(parsed.data.featured === undefined ? {} : { featured: parsed.data.featured }),
      ...(parsed.data.title === undefined ? {} : { title: parsed.data.title }),
      ...(parsed.data.description === undefined ? {} : { description: parsed.data.description }),
      ...(parsed.data.tools === undefined ? {} : { tools: parsed.data.tools }),
      ...(parsed.data.tags === undefined ? {} : { tags: parsed.data.tags }),
    }).where(eq(gallerySubmissionsTable.id, id)).returning();
    if (!updated) return response("Submission not found.", 404);

    const nextStatus = parsed.data.status;
    if (
      nextStatus &&
      nextStatus !== existing.status &&
      (nextStatus === "published" || nextStatus === "rejected")
    ) {
      after(() =>
        notifyGalleryModerated({
          userId: updated.userId,
          creatorName: updated.creatorName,
          submissionTitle: updated.title,
          themeId: updated.themeId,
          status: nextStatus,
        }),
      );
    }

    return NextResponse.json(updated);
  }
  if (resource === "attempts") {
    const parsed = attemptReviewSchema.safeParse(body);
    if (!parsed.success) return response("Choose a valid video review status.");
    const [existing] = await db
      .select({ reviewStatus: attemptsTable.reviewStatus })
      .from(attemptsTable)
      .where(and(eq(attemptsTable.id, id), eq(attemptsTable.status, "verified")))
      .limit(1);
    if (!existing) return response("Verified attempt not found.", 404);

    const [updated] = await db.update(attemptsTable).set({
      reviewStatus: parsed.data.reviewStatus,
      reviewedBy: parsed.data.reviewStatus === "none" ? null : actor.userId,
      reviewedAt: parsed.data.reviewStatus === "none" ? null : new Date(),
    })
      .where(and(eq(attemptsTable.id, id), eq(attemptsTable.status, "verified"))).returning();
    if (!updated) return response("Verified attempt not found.", 404);

    const nextReview = parsed.data.reviewStatus;
    if (
      nextReview !== existing.reviewStatus &&
      (nextReview === "approved" || nextReview === "rejected")
    ) {
      after(() =>
        notifyChallengeReviewed({
          userId: updated.userId,
          displayName: updated.displayName,
          challengeId: updated.challengeId,
          elapsedMs: updated.elapsedMs,
          reviewStatus: nextReview,
        }),
      );
    }

    return NextResponse.json(updated);
  }
  if (resource === "team" && actor.role === "admin") {
    const parsed = body as { role?: unknown } | null;
    if (!parsed || (parsed.role !== "operations" && parsed.role !== "content")) return response("Choose a valid staff role.");
    const [updated] = await db.update(adminRolesTable).set({ role: parsed.role, grantedBy: actor.userId, updatedAt: new Date() })
      .where(eq(adminRolesTable.userId, id)).returning();
    return updated ? NextResponse.json(updated) : response("Sub-admin not found.", 404);
  }

  return response("This section cannot be edited.", 405);
}

export async function DELETE(_request: Request, context: Params) {
  const { resource, id } = await context.params;
  if (!scopes[resource]) return response("Unknown admin section.", 404);
  const actor = await access(resource);
  if (!actor) return response("Admin access required.", 403);
  if (!isUuid(id)) return response("Record not found.", 404);

  if (resource === "products") {
    const [updated] = await db.update(productsTable).set({ published: false, updatedAt: new Date() })
      .where(eq(productsTable.id, id)).returning({ id: productsTable.id });
    return updated ? NextResponse.json({ archived: true }) : response("Product not found.", 404);
  }
  if (resource === "challenges") {
    const [challenge] = await db.select().from(challengesTable)
      .where(eq(challengesTable.id, id)).limit(1);
    if (!challenge) return response("Challenge not found.", 404);

    const attempts = await db.select({ id: attemptsTable.id })
      .from(attemptsTable).where(eq(attemptsTable.challengeId, id));
    const allChunks = attempts.length
      ? await db.select().from(attemptChunksTable)
          .where(inArray(attemptChunksTable.attemptId, attempts.map((attempt) => attempt.id)))
      : [];

    await db.delete(challengesTable).where(eq(challengesTable.id, id));
    await Promise.allSettled([
      ...(challenge.drawingSvgKey ? [deleteObject(challenge.drawingSvgKey)] : []),
      ...allChunks.map((chunk) => deleteObject(chunkKey(chunk.attemptId, chunk.chunkIndex, chunk.contentType))),
    ]);
    revalidatePath("/challenges");
    revalidatePath("/challenges/[slug]", "page");
    return NextResponse.json({ deleted: true });
  }
  if (resource === "themes") {
    const [theme] = await db.select().from(galleryThemesTable)
      .where(eq(galleryThemesTable.id, id)).limit(1);
    if (!theme) return response("Theme not found.", 404);

    const submissions = await db.select().from(gallerySubmissionsTable)
      .where(eq(gallerySubmissionsTable.themeId, id));
    await db.delete(galleryThemesTable).where(eq(galleryThemesTable.id, id));
    const objects = [
      ...(theme.thumbnailKey ? [theme.thumbnailKey] : []),
      ...submissions.flatMap((submission) => [
        ...submission.imageKeys,
        ...(submission.modelKey ? [submission.modelKey] : []),
      ]),
    ];
    await Promise.allSettled(objects.map(deleteObject));
    revalidatePath("/gallery");
    revalidatePath("/gallery/[slug]", "page");
    return NextResponse.json({ deleted: true });
  }
  if (resource === "orders") {
    const [updated] = await db.update(ordersTable)
      .set({ fulfillmentStatus: "cancelled", updatedAt: new Date() })
      .where(eq(ordersTable.id, id))
      .returning({ id: ordersTable.id });
    return updated ? NextResponse.json({ cancelled: true }) : response("Order not found.", 404);
  }
  if (resource === "quotes") {
    const [deleted] = await db.delete(quoteRequestsTable).where(eq(quoteRequestsTable.id, id)).returning({ id: quoteRequestsTable.id });
    return deleted ? NextResponse.json({ deleted: true }) : response("Quote request not found.", 404);
  }
  if (resource === "gallery") {
    const [submission] = await db.select().from(gallerySubmissionsTable).where(eq(gallerySubmissionsTable.id, id)).limit(1);
    if (!submission) return response("Submission not found.", 404);
    await db.delete(gallerySubmissionsTable).where(eq(gallerySubmissionsTable.id, id));
    await Promise.allSettled([...submission.imageKeys, ...(submission.modelKey ? [submission.modelKey] : [])].map(deleteObject));
    return NextResponse.json({ deleted: true });
  }
  if (resource === "team" && actor.role === "admin") {
    const [deleted] = await db.delete(adminRolesTable).where(eq(adminRolesTable.userId, id)).returning({ userId: adminRolesTable.userId });
    return deleted ? NextResponse.json({ deleted: true }) : response("Sub-admin not found.", 404);
  }

  return response("This section cannot be deleted.", 405);
}
