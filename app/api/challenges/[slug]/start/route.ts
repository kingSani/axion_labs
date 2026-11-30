import { NextResponse } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attemptsTable, challengesTable } from "@/db/schema";
import { ensureGuestToken } from "@/lib/challenges/guest";
import { resolveParticipant } from "@/lib/challenges/identity";
import { fail } from "@/lib/challenges/http";
import { GUEST_ATTEMPTS_PER_HOUR, USER_ATTEMPTS_PER_HOUR } from "@/lib/challenges/constants";

const bodySchema = z.object({ displayName: z.string().trim().min(2).max(24).optional() });

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const body = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!body.success) return fail("Display name must be 2 to 24 characters.", 400);

  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(and(eq(challengesTable.slug, slug), eq(challengesTable.isActive, true)))
    .limit(1);
  if (!challenge) return fail("Challenge not found.", 404);

  const participant = await resolveParticipant();
  let userId: string | null = null;
  let guestToken: string | null = null;
  let displayName: string;
  if (participant.kind === "user") {
    userId = participant.userId;
    displayName = participant.name;
  } else {
    guestToken = await ensureGuestToken();
    displayName = body.data.displayName ?? `Guest-${guestToken.slice(0, 4)}`;
  }

  const owner = userId
    ? eq(attemptsTable.userId, userId)
    : eq(attemptsTable.guestToken, guestToken as string);

  // Rate limit: attempts created in the last hour.
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(attemptsTable)
    .where(and(owner, gt(attemptsTable.createdAt, new Date(Date.now() - 3_600_000))));
  const limit = userId ? USER_ATTEMPTS_PER_HOUR : GUEST_ATTEMPTS_PER_HOUR;
  if (count >= limit) {
    return fail(`Attempt limit reached (${limit} per hour). Try again later.`, 429);
  }

  // One live attempt at a time: abandon any earlier pending/active one.
  await db
    .update(attemptsTable)
    .set({
      status: "rejected",
      flags: sql`${attemptsTable.flags} || ${JSON.stringify([{ type: "abandoned", at: new Date().toISOString() }])}::jsonb`,
    })
    .where(
      and(
        owner,
        eq(attemptsTable.challengeId, challenge.id),
        inArray(attemptsTable.status, ["pending", "active"]),
      ),
    );

  let target = Number(challenge.targetMassG);
  if (challenge.randomiseTarget) {
    const spread = challenge.randomisePct / 100;
    const factor = 1 + ((randomInt(0, 20001) - 10000) / 10000) * spread;
    target = Math.round(target * factor * 10) / 10;
  }

  const [attempt] = await db
    .insert(attemptsTable)
    .values({
      challengeId: challenge.id,
      userId,
      guestToken,
      displayName,
      sessionCode: randomBytes(3).toString("hex").toUpperCase(),
      targetMassG: String(target),
    })
    .returning({ id: attemptsTable.id, sessionCode: attemptsTable.sessionCode });

  return NextResponse.json({
    attemptId: attempt.id,
    sessionCode: attempt.sessionCode,
    targetMassG: target,
    tolerancePct: Number(challenge.tolerancePct),
    material: challenge.material,
    densityGCm3: Number(challenge.densityGCm3),
  });
}
