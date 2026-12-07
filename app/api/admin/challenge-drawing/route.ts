import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import { fail } from "@/lib/challenges/http";
import { presignChunkUpload } from "@/lib/storage-r2";

const MAX_SVG_SIZE = 2 * 1024 * 1024;

export async function POST(request: Request) {
  const actor = await getAdminActor();
  if (!actor || !canAccessAdmin(actor, "content")) {
    return fail("You do not have permission to upload challenge drawings.", 403);
  }

  const body = (await request.json().catch(() => null)) as {
    fileName?: string;
    size?: number;
  } | null;
  if (!body) return fail("Invalid upload request.", 400);
  if (body.fileName?.split(".").pop()?.toLowerCase() !== "svg") {
    return fail("Challenge drawings must be SVG files.", 400);
  }
  if (!Number.isInteger(body.size) || body.size! <= 0 || body.size! > MAX_SVG_SIZE) {
    return fail("Challenge SVG files must be 2 MB or smaller.", 413);
  }

  const key = `challenge-drawings/${randomUUID()}.svg`;
  const contentType = "image/svg+xml";
  const uploadUrl = await presignChunkUpload(key, contentType);
  return NextResponse.json({ key, uploadUrl, contentType });
}
