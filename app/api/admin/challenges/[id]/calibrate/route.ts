import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import { fail } from "@/lib/challenges/http";
import { computeMass, MAX_STL_BYTES, StlError } from "@/lib/challenges/stl-mass";
import { isUuid } from "@/lib/gallery/keys";

/**
 * Admin reference-STL auto-calibration endpoint.
 * Accepts a reference `.stl` file (and optional `material`, `densityGCm3`, `tolerancePct`),
 * verifies watertightness via lib/challenges/stl-mass.ts, computes targetMassG,
 * and marks the challenge `calibrated = true` so the weekly auto-scheduler can pick it.
 */
export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const actor = await getAdminActor();
  if (!actor || !canAccessAdmin(actor, "content")) {
    return fail("Admin content permission required to calibrate challenges.", 403);
  }

  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("Challenge not found.", 404);

  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(eq(challengesTable.id, id))
    .limit(1);
  if (!challenge) return fail("Challenge not found.", 404);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return fail("Attach a reference STL file.", 400);
  }
  if (file.size > MAX_STL_BYTES) {
    return fail("Reference STL is too large (max 25 MB).", 413);
  }

  const materialOverride = form?.get("material");
  const densityOverride = form?.get("densityGCm3");
  const toleranceOverride = form?.get("tolerancePct");

  const material =
    typeof materialOverride === "string" && materialOverride.trim().length > 0
      ? materialOverride.trim()
      : challenge.material;
  const densityGCm3 =
    typeof densityOverride === "string" && densityOverride.trim().length > 0
      ? Number(densityOverride)
      : Number(challenge.densityGCm3);
  const tolerancePct =
    typeof toleranceOverride === "string" && toleranceOverride.trim().length > 0
      ? Number(toleranceOverride)
      : Number(challenge.tolerancePct);

  if (!Number.isFinite(densityGCm3) || densityGCm3 <= 0 || densityGCm3 > 100) {
    return fail("Enter a valid material density (g/cm³).", 400);
  }
  if (!Number.isFinite(tolerancePct) || tolerancePct <= 0 || tolerancePct > 100) {
    return fail("Enter a valid tolerance percentage.", 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let massResult;
  try {
    massResult = computeMass(bytes, densityGCm3);
  } catch (error) {
    if (error instanceof StlError) return fail(error.message, 422);
    throw error;
  }

  if (!massResult.watertight) {
    return fail(
      "Reference STL is not watertight. Export a single closed solid and try again.",
      422,
    );
  }
  if (!Number.isFinite(massResult.massG) || massResult.massG <= 0) {
    return fail("Reference STL has zero volume.", 422);
  }

  const targetMassG = massResult.massG.toFixed(3);
  const [updated] = await db
    .update(challengesTable)
    .set({
      material,
      densityGCm3: densityGCm3.toFixed(4),
      targetMassG,
      tolerancePct: tolerancePct.toFixed(2),
      calibrated: true,
    })
    .where(eq(challengesTable.id, id))
    .returning();

  revalidatePath("/challenges");
  revalidatePath("/journey");
  revalidatePath("/challenges/[slug]", "page");

  return NextResponse.json({
    calibrated: true,
    challenge: updated,
    volumeCm3: Number(massResult.volumeCm3.toFixed(3)),
    targetMassG: Number(targetMassG),
    material,
    densityGCm3,
  });
}
