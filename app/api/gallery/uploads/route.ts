import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCaller } from "@/lib/gallery/admin";
import {
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_MODEL_BYTES,
  MODEL_TYPES,
} from "@/lib/gallery/constants";
import { galleryKey } from "@/lib/gallery/keys";
import {
  formatGalleryValidationError,
  uploadRequestSchema,
} from "@/lib/gallery/validation";
import { presignChunkUpload } from "@/lib/storage-r2";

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

// Step 1 of a submission: hand back short-lived presigned PUT URLs so the browser
// uploads straight to R2. Files never pass through our server (no bandwidth cost here).
export async function POST(request: Request) {
  const { userId } = await getCaller();
  if (!userId) return errorResponse("Sign in to upload your design.", 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return errorResponse("Invalid upload request payload.", 400);
  }

  const parsed = uploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    const { message, fieldErrors } = formatGalleryValidationError(parsed.error);
    return errorResponse(message, 400, fieldErrors);
  }
  const { images, model } = parsed.data;

  const uploads: {
    kind: "image" | "model";
    key: string;
    uploadUrl: string;
    contentType: string;
  }[] = [];

  try {
    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      const ext = IMAGE_TYPES[image.contentType];
      if (!ext) {
        return errorResponse(
          `Image ${i + 1} must be a JPEG, PNG, or WebP file.`,
          400,
          { images: `Image ${i + 1} must be a JPEG, PNG, or WebP file.` },
        );
      }
      if (image.size > MAX_IMAGE_BYTES) {
        return errorResponse(
          `Image ${i + 1} is larger than 5 MB. Please use a smaller image.`,
          413,
          { images: `Image ${i + 1} exceeds the 5 MB limit.` },
        );
      }
      const key = galleryKey(userId, randomUUID(), ext);
      uploads.push({
        kind: "image",
        key,
        contentType: image.contentType,
        uploadUrl: await presignChunkUpload(key, image.contentType),
      });
    }

    const modelExt = model.fileName.split(".").pop()?.toLowerCase() ?? "";
    if (modelExt !== "glb") {
      return errorResponse(
        "3D model must be a .glb file. STL and other formats are not accepted.",
        400,
        {
          model:
            "3D model must be a .glb file. STL and other formats are not accepted.",
        },
      );
    }
    if (model.size > MAX_MODEL_BYTES) {
      return errorResponse("The 3D model must be 30 MB or smaller.", 413, {
        model: "The 3D model exceeds the 30 MB limit.",
      });
    }

    const modelKey = galleryKey(userId, randomUUID(), "glb");
    const contentType = MODEL_TYPES.glb;
    uploads.push({
      kind: "model",
      key: modelKey,
      contentType,
      uploadUrl: await presignChunkUpload(modelKey, contentType),
    });

    return NextResponse.json({ uploads });
  } catch (err) {
    console.error("Failed to presign gallery upload:", err);
    return errorResponse(
      "Could not prepare file uploads right now. Please try again shortly.",
      500,
    );
  }
}
