import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attemptChunksTable } from "@/db/schema";
import { isUuid, loadOwnedAttempt } from "@/lib/challenges/attempts";
import { fail } from "@/lib/challenges/http";
import { CHUNK_GRACE_MS } from "@/lib/challenges/constants";
import { chunkKey, headChunk, presignChunkUpload } from "@/lib/storage-r2";

const bodySchema = z.object({
  action: z.enum(["presign", "ack"]),
  index: z.number().int().min(0).max(100_000),
  contentType: z.string().max(60).optional(),
});

// presign: returns a 5-minute PUT URL for exactly one chunk object of this attempt.
// ack:     after the PUT, the server checks R2 itself and logs the arrival time.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("Attempt not found.", 404);
  const attempt = await loadOwnedAttempt(id);
  if (!attempt) return fail("Attempt not found.", 404);

  const withinGrace =
    attempt.submittedAt !== null &&
    Date.now() - attempt.submittedAt.getTime() <= CHUNK_GRACE_MS;
  if (attempt.status !== "active" && !withinGrace) {
    return fail("This attempt is not accepting recording data.", 409);
  }

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Invalid request.", 400);

  const key = chunkKey(id, body.data.index, body.data.contentType);

  if (body.data.action === "presign") {
    const url = await presignChunkUpload(key, body.data.contentType ?? "video/webm");
    return NextResponse.json({ url });
  }

  const size = await headChunk(key);
  if (size === null) return fail("Chunk not found in storage yet.", 404);
  await db
    .insert(attemptChunksTable)
    .values({
      attemptId: id,
      chunkIndex: body.data.index,
      size,
      contentType: body.data.contentType ?? "video/webm",
    })
    .onConflictDoUpdate({
      target: [attemptChunksTable.attemptId, attemptChunksTable.chunkIndex],
      set: { size, receivedAt: sql`now()` },
    });
  return NextResponse.json({ ok: true });
}
