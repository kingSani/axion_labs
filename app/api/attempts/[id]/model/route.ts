import { after, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attemptChunksTable, attemptsTable, challengesTable } from "@/db/schema";
import { isUuid, loadOwnedAttempt } from "@/lib/challenges/attempts";
import { fail } from "@/lib/challenges/http";
import { MODEL_UPLOAD_GRACE_MS } from "@/lib/challenges/constants";
import { checkMass, computeMass, MAX_STL_BYTES, StlError } from "@/lib/challenges/stl-mass";
import { notifyChallengeSubmitted } from "@/lib/email/notifications";
import { recordDailyStreakActivity } from "@/lib/journey/queries";

function addFlag(type: string, detail?: string) {
  const entry = [{ type, at: new Date().toISOString(), detail }];
  return sql`${attemptsTable.flags} || ${JSON.stringify(entry)}::jsonb`;
}

// Receives the STL AFTER the clock has stopped. The file must match the hash
// committed at Submit, so the model cannot change after the timer ends.
// The file is processed in memory and never stored; only the result is kept.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("Attempt not found.", 404);
  const attempt = await loadOwnedAttempt(id);
  if (!attempt) return fail("Attempt not found.", 404);
  if (attempt.status !== "submitted" || !attempt.submittedAt) {
    return fail("This attempt is not waiting for a model.", 409);
  }

  let loadedChallenge: { title: string; slug: string } | null = null;

  const reject = async (message: string, flag: string, extra: Partial<typeof attemptsTable.$inferInsert> = {}) => {
    await db
      .update(attemptsTable)
      .set({ status: "rejected", flags: addFlag(flag, message), ...extra })
      .where(and(eq(attemptsTable.id, id), eq(attemptsTable.status, "submitted")));

    if (attempt.userId) {
      after(() =>
        notifyChallengeSubmitted({
          userId: attempt.userId,
          displayName: attempt.displayName,
          challengeId: attempt.challengeId,
          challengeTitle: loadedChallenge?.title,
          challengeSlug: loadedChallenge?.slug,
          status: "rejected",
          elapsedMs: attempt.elapsedMs,
          rejectReason: message,
        }),
      );
    }

    return NextResponse.json({ status: "rejected", error: message }, { status: 422 });
  };

  if (Date.now() - attempt.submittedAt.getTime() > MODEL_UPLOAD_GRACE_MS) {
    return reject("The STL was uploaded too long after you submitted.", "model_late");
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("Attach your STL file.", 400);
  if (file.size > MAX_STL_BYTES) return fail("STL file is too large (max 25 MB).", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (hash !== attempt.committedModelHash) {
    return reject("This file is not the model you submitted.", "hash_mismatch");
  }

  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(eq(challengesTable.id, attempt.challengeId))
    .limit(1);
  if (!challenge) return fail("Challenge not found.", 404);
  loadedChallenge = { title: challenge.title, slug: challenge.slug };

  let result;
  try {
    result = computeMass(bytes, Number(challenge.densityGCm3));
  } catch (error) {
    if (error instanceof StlError) return reject(error.message, "bad_stl", { modelFileHash: hash });
    throw error;
  }
  if (!result.watertight) {
    return reject(
      "The mesh is not watertight. Export a single closed solid and try again.",
      "not_watertight",
      { modelFileHash: hash },
    );
  }

  const target = Number(attempt.targetMassG);
  const check = checkMass(result.massG, target, Number(challenge.tolerancePct));

  const [{ chunkCount }] = await db
    .select({ chunkCount: sql<number>`count(*)::int` })
    .from(attemptChunksTable)
    .where(eq(attemptChunksTable.attemptId, id));

  if (chunkCount === 0) {
    return reject(
      "No screen recording was received for this attempt.",
      "missing_recording",
      {
        modelFileHash: hash,
        submittedMassG: result.massG.toFixed(3),
        massErrorPct: check.errorPct.toFixed(3),
      },
    );
  }

  const finalStatus = check.valid ? "verified" : "rejected";
  const submittedMassG = result.massG.toFixed(3);
  const massErrorPct = check.errorPct.toFixed(3);

  await db
    .update(attemptsTable)
    .set({
      status: finalStatus,
      massValid: check.valid,
      submittedMassG,
      massErrorPct,
      modelFileHash: hash,
    })
    .where(and(eq(attemptsTable.id, id), eq(attemptsTable.status, "submitted")));

  if (finalStatus === "verified" && attempt.userId) {
    await recordDailyStreakActivity(attempt.userId);
  }

  after(() =>
    notifyChallengeSubmitted({
      userId: attempt.userId,
      displayName: attempt.displayName,
      challengeId: attempt.challengeId,
      challengeTitle: challenge.title,
      challengeSlug: challenge.slug,
      status: finalStatus,
      elapsedMs: attempt.elapsedMs,
      submittedMassG,
      targetMassG: target.toFixed(3),
      errorPct: massErrorPct,
      rejectReason: check.valid
        ? undefined
        : `Submitted mass (${submittedMassG} g) was outside the ±${challenge.tolerancePct}% tolerance around ${target.toFixed(3)} g (${massErrorPct}% error).`,
    }),
  );

  return NextResponse.json({
    status: finalStatus,
    valid: check.valid,
    massG: Number(submittedMassG),
    targetMassG: target,
    errorPct: Number(massErrorPct),
    tolerancePct: Number(challenge.tolerancePct),
    elapsedMs: attempt.elapsedMs,
  });
}
