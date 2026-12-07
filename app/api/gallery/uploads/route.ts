import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { fail } from "@/lib/challenges/http";
import { getCaller } from "@/lib/gallery/admin";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_MODEL_BYTES, MODEL_TYPES } from "@/lib/gallery/constants";
import { galleryKey } from "@/lib/gallery/keys";
import { uploadRequestSchema } from "@/lib/gallery/validation";
import { presignChunkUpload } from "@/lib/storage-r2";

// Step 1 of a submission: hand back short-lived presigned PUT URLs so the browser
// uploads straight to R2. Files never pass through our server (no bandwidth cost here).
export async function POST(request: Request) {
  const { userId } = await getCaller();
  if (!userId) return fail("Sign in to upload your work.", 401);

  const parsed = uploadRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Invalid upload request.", 400);
  const { images, model } = parsed.data;

  const uploads: { kind: "image" | "model"; key: string; uploadUrl: string; contentType: string }[] = [];

  for (const image of images) {
    const ext = IMAGE_TYPES[image.contentType];
    if (!ext) return fail("Images must be JPEG, PNG or WebP.", 400);
    if (image.size > MAX_IMAGE_BYTES) return fail("Each image must be 5 MB or smaller.", 413);
    const key = galleryKey(userId, randomUUID(), ext);
    uploads.push({ kind: "image", key, contentType: image.contentType, uploadUrl: await presignChunkUpload(key, image.contentType) });
  }

  if (model) {
    const ext = model.fileName.split(".").pop()?.toLowerCase() ?? "";
    if (ext !== "glb") return fail("3D models must be .glb files. STL files are not accepted.", 400);
    const contentType = MODEL_TYPES.glb;
    if (model.size > MAX_MODEL_BYTES) return fail("The 3D model must be 30 MB or smaller.", 413);
    const key = galleryKey(userId, randomUUID(), ext);
    uploads.push({ kind: "model", key, contentType, uploadUrl: await presignChunkUpload(key, contentType) });
  }

  return NextResponse.json({ uploads });
}
