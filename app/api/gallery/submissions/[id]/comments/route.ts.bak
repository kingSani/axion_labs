import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { galleryCommentsTable, gallerySubmissionsTable } from "@/db/schema";
import { fail } from "@/lib/challenges/http";
import { getCaller } from "@/lib/gallery/admin";
import { isUuid } from "@/lib/gallery/keys";

const commentSchema = z.object({
  body: z.string().trim().min(2, "Comment is too short.").max(1000, "Max 1000 characters."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { userId, name } = await getCaller();
  if (!userId) return fail("Sign in to comment.", 401);
  if (!isUuid(id)) return fail("Submission not found.", 404);

  const parsed = commentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid comment.", 400);
  }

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

  const [created] = await db
    .insert(galleryCommentsTable)
    .values({ submissionId: id, userId, authorName: name, body: parsed.data.body })
    .returning();

  return NextResponse.json(
    {
      id: created.id,
      userId: created.userId,
      authorName: created.authorName,
      body: created.body,
      createdAt: created.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
