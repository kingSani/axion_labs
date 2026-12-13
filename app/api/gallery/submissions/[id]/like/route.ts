import { and, count, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { galleryLikesTable, gallerySubmissionsTable } from "@/db/schema";
import { fail } from "@/lib/challenges/http";
import { getCaller } from "@/lib/gallery/admin";
import { isUuid } from "@/lib/gallery/keys";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { userId } = await getCaller();
  if (!userId) return fail("Sign in to like designs.", 401);
  if (!isUuid(id)) return fail("Submission not found.", 404);

  const [submission] = await db
    .select({ id: gallerySubmissionsTable.id })
    .from(gallerySubmissionsTable)
    .where(
      and(
        eq(gallerySubmissionsTable.id, id),
        eq(gallerySubmissionsTable.status, "published"),
      ),
    )
    .limit(1);
  if (!submission) return fail("Submission not found.", 404);

  const removed = await db
    .delete(galleryLikesTable)
    .where(
      and(
        eq(galleryLikesTable.submissionId, id),
        eq(galleryLikesTable.userId, userId),
      ),
    )
    .returning({ submissionId: galleryLikesTable.submissionId });

  const liked = removed.length === 0;
  if (liked) {
    await db
      .insert(galleryLikesTable)
      .values({ submissionId: id, userId })
      .onConflictDoNothing();
  }

  const [{ total }] = await db
    .select({ total: count() })
    .from(galleryLikesTable)
    .where(eq(galleryLikesTable.submissionId, id));

  return NextResponse.json({ liked, count: total });
}
