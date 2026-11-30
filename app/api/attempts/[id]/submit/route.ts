import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attemptsTable } from "@/db/schema";
import { isUuid, loadOwnedAttempt } from "@/lib/challenges/attempts";
import { fail } from "@/lib/challenges/http";
import { MAX_ACTIVE_MS, MODEL_UPLOAD_GRACE_MS } from "@/lib/challenges/constants";

const bodySchema = z.object({ modelHash: z.string().regex(/^[a-f0-9]{64}$/) });

// Stops the clock. submitted_at and elapsed_ms are computed by the database from
// its own clock; the client's SHA-256 commits it to the STL it will upload next.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("Attempt not found.", 404);
  const attempt = await loadOwnedAttempt(id);
  if (!attempt) return fail("Attempt not found.", 404);
  if (attempt.status !== "active") return fail("This attempt is not active.", 409);

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Missing model hash.", 400);

  const [row] = await db
    .update(attemptsTable)
    .set({
      status: "submitted",
      submittedAt: sql`now()`,
      elapsedMs: sql`(extract(epoch from (now() - ${attemptsTable.startedAt})) * 1000)::int`,
      committedModelHash: body.data.modelHash,
    })
    .where(and(eq(attemptsTable.id, id), eq(attemptsTable.status, "active")))
    .returning({ elapsedMs: attemptsTable.elapsedMs, submittedAt: attemptsTable.submittedAt });
  if (!row) return fail("This attempt is not active.", 409);

  if ((row.elapsedMs ?? 0) > MAX_ACTIVE_MS) {
    await db.update(attemptsTable).set({ status: "rejected" }).where(eq(attemptsTable.id, id));
    return fail("This attempt ran too long and was discarded.", 410);
  }

  return NextResponse.json({
    elapsedMs: row.elapsedMs,
    uploadWithinMs: MODEL_UPLOAD_GRACE_MS,
  });
}
