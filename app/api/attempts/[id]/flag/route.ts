import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attemptsTable } from "@/db/schema";
import { isUuid, loadOwnedAttempt } from "@/lib/challenges/attempts";
import { fail } from "@/lib/challenges/http";
import { FLAG_TYPES } from "@/lib/challenges/constants";

const bodySchema = z.object({
  type: z.enum(FLAG_TYPES),
  detail: z.string().trim().max(200).optional(),
});

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("Attempt not found.", 404);
  const attempt = await loadOwnedAttempt(id);
  if (!attempt) return fail("Attempt not found.", 404);
  if (attempt.status !== "active") return NextResponse.json({ ok: true });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Invalid request.", 400);

  const entry = [{ type: body.data.type, at: new Date().toISOString(), detail: body.data.detail }];
  await db
    .update(attemptsTable)
    .set({ flags: sql`${attemptsTable.flags} || ${JSON.stringify(entry)}::jsonb` })
    .where(and(eq(attemptsTable.id, id), eq(attemptsTable.status, "active")));
  return NextResponse.json({ ok: true });
}
