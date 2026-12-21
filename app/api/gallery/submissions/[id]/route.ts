import { after, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { gallerySubmissionsTable } from "@/db/schema";
import { fail } from "@/lib/challenges/http";
import { notifyGalleryModerated } from "@/lib/email/notifications";
import { getCaller } from "@/lib/gallery/admin";
import { isUuid } from "@/lib/gallery/keys";
import { moderationSchema } from "@/lib/gallery/validation";
import { deleteObject } from "@/lib/storage-r2";

// Moderators publish, reject or feature a submission.
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const caller = await getCaller();
  if (!caller.isAdmin) return fail("Not allowed.", 403);
  if (!isUuid(id)) return fail("Submission not found.", 404);

  const parsed = moderationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Invalid request.", 400);
  const { status, featured } = parsed.data;

  const [existing] = await db
    .select({ status: gallerySubmissionsTable.status })
    .from(gallerySubmissionsTable)
    .where(eq(gallerySubmissionsTable.id, id))
    .limit(1);
  if (!existing) return fail("Submission not found.", 404);

  const [updated] = await db
    .update(gallerySubmissionsTable)
    .set({
      ...(status ? { status, publishedAt: status === "published" ? new Date() : null } : {}),
      ...(featured === undefined ? {} : { featured }),
    })
    .where(eq(gallerySubmissionsTable.id, id))
    .returning({
      id: gallerySubmissionsTable.id,
      status: gallerySubmissionsTable.status,
      featured: gallerySubmissionsTable.featured,
      userId: gallerySubmissionsTable.userId,
      creatorName: gallerySubmissionsTable.creatorName,
      title: gallerySubmissionsTable.title,
      themeId: gallerySubmissionsTable.themeId,
    });
  if (!updated) return fail("Submission not found.", 404);

  if (
    status &&
    status !== existing.status &&
    (status === "published" || status === "rejected")
  ) {
    after(() =>
      notifyGalleryModerated({
        userId: updated.userId,
        creatorName: updated.creatorName,
        submissionTitle: updated.title,
        themeId: updated.themeId,
        status,
      }),
    );
  }

  return NextResponse.json({
    id: updated.id,
    status: updated.status,
    featured: updated.featured,
  });
}

// Owners (and moderators) can remove a submission; its files are deleted from R2.
export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const caller = await getCaller();
  if (!caller.userId) return fail("Sign in first.", 401);
  if (!isUuid(id)) return fail("Submission not found.", 404);

  const [row] = await db.select().from(gallerySubmissionsTable).where(eq(gallerySubmissionsTable.id, id)).limit(1);
  if (!row || (row.userId !== caller.userId && !caller.isAdmin)) return fail("Submission not found.", 404);

  await db.delete(gallerySubmissionsTable).where(eq(gallerySubmissionsTable.id, id));
  await Promise.allSettled([...row.imageKeys, ...(row.modelKey ? [row.modelKey] : [])].map(deleteObject));
  return NextResponse.json({ deleted: true });
}
