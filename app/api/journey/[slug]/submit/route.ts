import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable, journeyProgressTable } from "@/db/schema";
import { resolveParticipant } from "@/lib/challenges/identity";
import { fail } from "@/lib/challenges/http";
import { computeMass, MAX_STL_BYTES, StlError } from "@/lib/challenges/stl-mass";
import { validateJourneyStl } from "@/lib/journey/logic";
import { recordDailyStreakActivity } from "@/lib/journey/queries";

/**
 * Flexible STL submission for a "Zero to Hero" Journey level:
 * - Requires sign-in and sequential unlock (Level 1 always unlocked; Level N requires Level N-1).
 * - Validates watertightness (and mass tolerance if calibrated).
 * - Records progress and updates the user's daily streak.
 */
export async function POST(
  request: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  const participant = await resolveParticipant();
  if (participant.kind !== "user") {
    return fail("Sign in to submit your Journey model.", 401);
  }

  const [levelRow] = await db
    .select()
    .from(challengesTable)
    .where(
      and(eq(challengesTable.slug, slug), eq(challengesTable.mode, "journey")),
    )
    .limit(1);

  if (!levelRow || !Number.isInteger(levelRow.journeyLevel)) {
    return fail("Journey level not found.", 404);
  }
  const levelNum = levelRow.journeyLevel as number;

  // Enforce sequential unlock: Level N requires Level N-1 completed.
  if (levelNum > 1) {
    const [prevDone] = await db
      .select({ level: journeyProgressTable.level })
      .from(journeyProgressTable)
      .where(
        and(
          eq(journeyProgressTable.userId, participant.userId),
          eq(journeyProgressTable.level, levelNum - 1),
        ),
      )
      .limit(1);
    if (!prevDone) {
      return fail(
        `Complete Level ${levelNum - 1} first to unlock Level ${levelNum}.`,
        403,
      );
    }
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("Attach your STL file.", 400);
  if (file.size > MAX_STL_BYTES) {
    return fail("STL file is too large (max 25 MB).", 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");

  let massResult;
  try {
    massResult = computeMass(bytes, Number(levelRow.densityGCm3));
  } catch (error) {
    if (error instanceof StlError) {
      return NextResponse.json(
        { completed: false, error: error.message },
        { status: 422 },
      );
    }
    throw error;
  }

  const check = validateJourneyStl(massResult, {
    calibrated: levelRow.calibrated,
    targetMassG: Number(levelRow.targetMassG),
    tolerancePct: Number(levelRow.tolerancePct),
  });

  if (!check.valid) {
    return NextResponse.json(
      {
        completed: false,
        validationMode: check.validationMode,
        massG: Number(check.massG.toFixed(3)),
        volumeCm3: Number(check.volumeCm3.toFixed(3)),
        targetMassG: check.targetMassG,
        errorPct: check.errorPct === null ? null : Number(check.errorPct.toFixed(2)),
        error: check.reason,
      },
      { status: 422 },
    );
  }

  const now = new Date();
  await db
    .insert(journeyProgressTable)
    .values({
      userId: participant.userId,
      challengeId: levelRow.id,
      level: levelNum,
      validationMode: check.validationMode,
      submittedMassG: check.massG.toFixed(3),
      volumeCm3: check.volumeCm3.toFixed(3),
      modelFileHash: hash,
      completedAt: now,
    })
    .onConflictDoUpdate({
      target: [journeyProgressTable.userId, journeyProgressTable.challengeId],
      set: {
        validationMode: check.validationMode,
        submittedMassG: check.massG.toFixed(3),
        volumeCm3: check.volumeCm3.toFixed(3),
        modelFileHash: hash,
        completedAt: now,
      },
    });

  const streak = await recordDailyStreakActivity(participant.userId, now);

  // Look up next level slug so the UI can show a direct "Next Level ->" CTA
  const [nextRow] = await db
    .select({ slug: challengesTable.slug, title: challengesTable.title, level: challengesTable.journeyLevel })
    .from(challengesTable)
    .where(
      and(
        eq(challengesTable.mode, "journey"),
        eq(challengesTable.journeyLevel, levelNum + 1),
      ),
    )
    .limit(1);

  return NextResponse.json({
    completed: true,
    level: levelNum,
    validationMode: check.validationMode,
    massG: Number(check.massG.toFixed(3)),
    volumeCm3: Number(check.volumeCm3.toFixed(3)),
    targetMassG: check.targetMassG,
    errorPct: check.errorPct === null ? null : Number(check.errorPct.toFixed(2)),
    streak,
    nextLevel: nextRow ?? null,
  });
}
