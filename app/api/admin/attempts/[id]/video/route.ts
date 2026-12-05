import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { attemptChunksTable } from "@/db/schema";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import { isUuid } from "@/lib/gallery/keys";
import { attemptVideoContentType, streamAttemptVideo } from "@/lib/storage-r2";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getAdminActor();
  if (!actor || !canAccessAdmin(actor, "content")) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Attempt not found." }, { status: 404 });

  const chunks = await db
    .select({ chunkIndex: attemptChunksTable.chunkIndex, contentType: attemptChunksTable.contentType })
    .from(attemptChunksTable)
    .where(eq(attemptChunksTable.attemptId, id))
    .orderBy(asc(attemptChunksTable.chunkIndex));
  if (chunks.length === 0) return NextResponse.json({ error: "No recording is available." }, { status: 404 });

  const contentType = await attemptVideoContentType(id, chunks[0]);
  if (!contentType) {
    return NextResponse.json({ error: "Unsupported recording format." }, { status: 415 });
  }

  return new Response(streamAttemptVideo(id, chunks), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
