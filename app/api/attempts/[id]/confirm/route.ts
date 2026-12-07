import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attemptsTable } from "@/db/schema";
import { isUuid, loadOwnedAttempt } from "@/lib/challenges/attempts";
import { fail } from "@/lib/challenges/http";
import { PENDING_TTL_MS } from "@/lib/challenges/constants";
import { attemptPrefix } from "@/lib/storage-r2";

const bodySchema = z.object({ displaySurface: z.string().max(20).optional() });

// The clock starts HERE, once the browser confirms the full screen is being recorded.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("Attempt not found.", 404);
  const attempt = await loadOwnedAttempt(id);
  if (!attempt) return fail("Attempt not found.", 404);
  if (attempt.status !== "pending") return fail("This attempt has already started.", 409);
  if (Date.now() - attempt.createdAt.getTime() > PENDING_TTL_MS) {
    return fail("This attempt expired. Please start again.", 410);
  }

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Invalid request.", 400);
  if (body.data.displaySurface && body.data.displaySurface !== "monitor") {
    return fail("Please share your entire screen, not a window or tab.", 400);
  }

  const [row] = await db
    .update(attemptsTable)
    .set({ status: "active", startedAt: sql`now()`, videoPrefix: attemptPrefix(id) })
    .where(and(eq(attemptsTable.id, id), eq(attemptsTable.status, "pending")))
    .returning({ startedAt: attemptsTable.startedAt });
  if (!row?.startedAt) return fail("This attempt has already started.", 409);

  return NextResponse.json({
    startedAt: row.startedAt.toISOString(),
    serverNow: new Date().toISOString(),
  });
}
