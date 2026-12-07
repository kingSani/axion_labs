import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import { fail } from "@/lib/challenges/http";
import { presignChunkUpload } from "@/lib/storage-r2";

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const actor = await getAdminActor();
  if (!actor || !canAccessAdmin(actor, "content")) {
    return fail("You do not have permission to upload theme thumbnails.", 403);
  }

  const body = (await request.json().catch(() => null)) as {
    contentType?: string;
    size?: number;
  } | null;
  if (!body) return fail("Invalid upload request.", 400);

  const extension = body.contentType ? IMAGE_TYPES[body.contentType] : undefined;
  if (!extension) return fail("Thumbnails must be JPEG, PNG or WebP images.", 400);
  if (!Number.isInteger(body.size) || body.size! <= 0 || body.size! > MAX_IMAGE_SIZE) {
    return fail("Theme thumbnails must be 5 MB or smaller.", 413);
  }

  const key = `themes/${randomUUID()}.${extension}`;
  const uploadUrl = await presignChunkUpload(key, body.contentType!);
  return NextResponse.json({ key, uploadUrl, contentType: body.contentType });
}
