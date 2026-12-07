import { NextResponse } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable, challengesTable } from "@/db/schema";
import { resolveParticipant } from "@/lib/challenges/identity";
import { fail } from "@/lib/challenges/http";
import { USER_ATTEMPTS_PER_HOUR } from "@/lib/challenges/constants";

export async function POST(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;

  const participant = await resolveParticipant();
  if (participant.kind !== "user") {
    return fail("Sign in to start a challenge.", 401);
  }

  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(and(eq(challengesTable.slug, slug), eq(challengesTable.isActive, true)))
    .limit(1);
  if (!challenge) return fail("Challenge not found.", 404);

  const userId = participant.userId;
  const displayName = participant.name;
  const owner = eq(attemptsTable.userId, userId);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(attemptsTable)
    .where(and(owner, gt(attemptsTable.createdAt, new Date(Date.now() - 3_600_000))));
  if (count >= USER_ATTEMPTS_PER_HOUR) {
    return fail(`Attempt limit reached (${USER_ATTEMPTS_PER_HOUR} per hour). Try again later.`, 429);
  }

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
      guestToken: null,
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
