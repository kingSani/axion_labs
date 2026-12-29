import { after, NextResponse } from "next/server";
import { and, count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { galleryThemesTable, gallerySubmissionsTable } from "@/db/schema";
import { notifyGallerySubmitted } from "@/lib/email/notifications";
import { getCaller } from "@/lib/gallery/admin";
import {
  MAX_IMAGE_BYTES,
  MAX_MODEL_BYTES,
  MAX_SUBMISSIONS_PER_THEME,
} from "@/lib/gallery/constants";
import {
  isImageKey,
  isModelKey,
  modelFormatOf,
  ownsKey,
} from "@/lib/gallery/keys";
import {
  createSubmissionSchema,
  formatGalleryValidationError,
} from "@/lib/gallery/validation";
import { headChunk } from "@/lib/storage-r2";

function errorResponse(
  error: string,
  status: number,
  fieldErrors?: Record<string, string>,
) {
  return NextResponse.json(
    fieldErrors ? { error, fieldErrors } : { error },
    { status },
  );
}

// Step 2: files are already in R2; record the submission as "pending" for moderation.
export async function POST(request: Request) {
  const { userId, name } = await getCaller();
  if (!userId) return errorResponse("Sign in to submit your design.", 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return errorResponse("Invalid submission payload.", 400);
  }

  const parsed = createSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const { message, fieldErrors } = formatGalleryValidationError(parsed.error);
    return errorResponse(message, 400, fieldErrors);
  }
  const input = parsed.data;

  const [theme] = await db
    .select()
    .from(galleryThemesTable)
    .where(eq(galleryThemesTable.id, input.themeId))
    .limit(1);
  if (!theme) {
    return errorResponse("Selected theme was not found.", 404, {
      themeId: "Selected theme was not found.",
    });
  }
  if (!theme.submissionsOpen) {
    return errorResponse("Submissions for this theme are closed.", 409, {
      themeId: "Submissions for this theme are closed.",
    });
  }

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
    return errorResponse(
      `You can submit up to ${MAX_SUBMISSIONS_PER_THEME} designs per theme.`,
      409,
    );
  }

  // Keys must be the caller's own, correctly typed, and really present in R2.
  for (let i = 0; i < input.imageKeys.length; i++) {
    const key = input.imageKeys[i];
    if (!ownsKey(userId, key) || !isImageKey(key)) {
      return errorResponse(`Image ${i + 1} upload is invalid.`, 400, {
        images: `Image ${i + 1} upload is invalid. Please re-select your images.`,
      });
    }
    const size = await headChunk(key);
    if (size === null) {
      return errorResponse(
        `Image ${i + 1} did not finish uploading. Please retry.`,
        400,
        { images: `Image ${i + 1} did not finish uploading. Please retry.` },
      );
    }
    if (size > MAX_IMAGE_BYTES) {
      return errorResponse(`Image ${i + 1} is larger than 5 MB.`, 413, {
        images: `Image ${i + 1} is larger than 5 MB.`,
      });
    }
  }

  // Compulsory .glb 3D model verification.
  if (
    !ownsKey(userId, input.modelKey) ||
    !isModelKey(input.modelKey) ||
    modelFormatOf(input.modelKey) !== "glb"
  ) {
    return errorResponse(
      "A valid .glb 3D model is required. STL and other formats are not accepted.",
      400,
      { model: "A valid .glb 3D model is required." },
    );
  }
  const modelSize = await headChunk(input.modelKey);
  if (modelSize === null) {
    return errorResponse(
      "The .glb 3D model did not finish uploading. Please retry.",
      400,
      { model: "The .glb 3D model did not finish uploading. Please retry." },
    );
  }
  if (modelSize > MAX_MODEL_BYTES) {
    return errorResponse("The 3D model is larger than 30 MB.", 413, {
      model: "The 3D model is larger than 30 MB.",
    });
  }

  try {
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
        modelKey: input.modelKey,
        modelFormat: "glb",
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

    return NextResponse.json(
      { id: created.id, status: "pending" },
      { status: 201 },
    );
  } catch (err) {
    console.error("Failed to save gallery submission:", err);
    return errorResponse(
      "Could not save your submission right now. Please try again.",
      500,
    );
  }
}
