import { after, NextResponse } from "next/server";
import { and, count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { galleryThemesTable, gallerySubmissionsTable } from "@/db/schema";
import { fail } from "@/lib/challenges/http";
import { notifyGallerySubmitted } from "@/lib/email/notifications";
import { getCaller } from "@/lib/gallery/admin";
import { MAX_IMAGE_BYTES, MAX_MODEL_BYTES, MAX_SUBMISSIONS_PER_THEME } from "@/lib/gallery/constants";
import { isImageKey, isModelKey, modelFormatOf, ownsKey } from "@/lib/gallery/keys";
import { createSubmissionSchema } from "@/lib/gallery/validation";
import { headChunk } from "@/lib/storage-r2";

// Step 2: files are already in R2; record the submission as "pending" for moderation.
export async function POST(request: Request) {
  const { userId, name } = await getCaller();
  if (!userId) return fail("Sign in to submit your work.", 401);

  const parsed = createSubmissionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Please check the form and try again.", 400);
  const input = parsed.data;

  const [theme] = await db.select().from(galleryThemesTable).where(eq(galleryThemesTable.id, input.themeId)).limit(1);
  if (!theme) return fail("Theme not found.", 404);
  if (!theme.submissionsOpen) return fail("Submissions for this theme are closed.", 409);

  const [{ total }] = await db
    .select({ total: count() })
    .from(gallerySubmissionsTable)
    .where(
      and(
        eq(gallerySubmissionsTable.themeId, theme.id),
        eq(gallerySubmissionsTable.userId, userId),
        ne(gallerySubmissionsTable.status, "rejected"),
      ),
    );
  if (total >= MAX_SUBMISSIONS_PER_THEME) {
    return fail(`You can submit up to ${MAX_SUBMISSIONS_PER_THEME} designs per theme.`, 409);
  }

  // Keys must be the caller's own, correctly typed, and really present in R2.
  for (const key of input.imageKeys) {
    if (!ownsKey(userId, key) || !isImageKey(key)) return fail("Invalid image upload.", 400);
    const size = await headChunk(key);
    if (size === null) return fail("An image did not finish uploading. Please retry.", 400);
    if (size > MAX_IMAGE_BYTES) return fail("An image is larger than 5 MB.", 413);
  }
  if (input.modelKey) {
    if (!ownsKey(userId, input.modelKey) || !isModelKey(input.modelKey)) return fail("Invalid 3D model upload.", 400);
    const size = await headChunk(input.modelKey);
    if (size === null) return fail("The 3D model did not finish uploading. Please retry.", 400);
    if (size > MAX_MODEL_BYTES) return fail("The 3D model is larger than 30 MB.", 413);
  }

  const [created] = await db
    .insert(gallerySubmissionsTable)
    .values({
      themeId: theme.id,
      userId,
      creatorName: name,
      title: input.title,
      description: input.description,
      tools: input.tools,
      tags: input.tags,
      imageKeys: input.imageKeys,
      modelKey: input.modelKey ?? null,
      modelFormat: input.modelKey ? modelFormatOf(input.modelKey) : null,
    })
    .returning({ id: gallerySubmissionsTable.id });

  after(() =>
    notifyGallerySubmitted({
      userId,
      creatorName: name,
      submissionTitle: input.title,
      themeTitle: theme.title,
      themeSlug: theme.slug,
    }),
  );

  return NextResponse.json({ id: created.id, status: "pending" }, { status: 201 });
}
