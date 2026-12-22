import { and, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { galleryCommentsTable } from "@/db/schema";
import { fail } from "@/lib/challenges/http";
import { getCaller } from "@/lib/gallery/admin";
import { isUuid } from "@/lib/gallery/keys";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; commentId: string }> },
) {
  const { id, commentId } = await context.params;
  const caller = await getCaller();
  if (!caller.userId) return fail("Sign in first.", 401);
  if (!isUuid(id) || !isUuid(commentId)) return fail("Comment not found.", 404);

  const [comment] = await db
    .select()
    .from(galleryCommentsTable)
    .where(
      and(
        eq(galleryCommentsTable.id, commentId),
        eq(galleryCommentsTable.submissionId, id),
      ),
    )
    .limit(1);

  if (!comment) {
    return fail("Comment not found.", 404);
  }
  if (comment.userId !== caller.userId) {
    return fail("You can only delete your own comments.", 403);
  }

  // Explicitly remove both the comment and any replies under it (also backed by ON DELETE CASCADE).
  const deleted = await db
    .delete(galleryCommentsTable)
    .where(
      and(
        eq(galleryCommentsTable.submissionId, id),
        or(
          eq(galleryCommentsTable.id, commentId),
          eq(galleryCommentsTable.parentId, commentId),
        ),
      ),
    )
    .returning({ id: galleryCommentsTable.id });

  return NextResponse.json({
    deleted: true,
    deletedIds: deleted.map((row) => row.id),
  });
}
