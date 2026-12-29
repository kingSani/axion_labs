/**
 * Queues the very first Bi-weekly Standard and Monthly Difficult challenges
 * for Monday, January 4, 2027 (first week of January 2027) in `pending_approval`
 * status so they prompt manual admin approval in /admin before going live.
 *
 * Subsequent cycles will rotate automatically (every 14 days for Standard,
 * every 1 month for Difficult) relative to when you approve the first launch.
 *
 * Uses `@neondatabase/serverless` over HTTPS (port 443).
 *
 * Usage:
 *   npm run schedule:initial -- --dry-run
 *   npm run schedule:initial
 */
import { config } from "dotenv";
import { and, eq, inArray } from "drizzle-orm";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { challengesTable, weeklyCyclesTable } from "../db/schema";
import {
  computeCycleEnd,
  FIRST_CHALLENGE_LAUNCH_UTC,
  getMonthKey,
  makeCycleKey,
  pickNextPoolDrawing,
  TRACK_CADENCE_LABEL,
} from "../lib/challenges/weekly";

config({ path: ".env.local" });
config();

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing in .env.local or environment.");
  }

  const db = drizzle({ client: neon(process.env.DATABASE_URL) });
  const startsAt = FIRST_CHALLENGE_LAUNCH_UTC;

  for (const track of ["standard", "difficult"] as const) {
    const cadence = TRACK_CADENCE_LABEL[track];
    const [existing] = await db
      .select()
      .from(weeklyCyclesTable)
      .where(
        and(
          eq(weeklyCyclesTable.track, track),
          inArray(weeklyCyclesTable.status, ["pending_approval", "active"]),
        ),
      )
      .limit(1);

    if (existing) {
      console.log(
        `[SKIP] ${cadence.padEnd(9)} (${track}): already has ${existing.status} cycle ${existing.weekKey}`,
      );
      continue;
    }

    const mode = track === "standard" ? "weekly_standard" : "weekly_difficult";
    const candidates = await db
      .select({
        id: challengesTable.id,
        slug: challengesTable.slug,
        title: challengesTable.title,
        drawingNumber: challengesTable.drawingNumber,
        calibrated: challengesTable.calibrated,
        lastScheduledAt: challengesTable.lastScheduledAt,
      })
      .from(challengesTable)
      .where(eq(challengesTable.mode, mode));

    const picked = pickNextPoolDrawing(candidates, { requireCalibrated: true });
    if (!picked) {
      console.log(
        `[WARN] ${cadence.padEnd(9)} (${track}): no calibrated drawings found. Run \`npm run calibrate:drawings\` first.`,
      );
      continue;
    }

    const endsAt = computeCycleEnd(startsAt, track);
    const weekKey = makeCycleKey(startsAt, track);

    if (dryRun) {
      console.log(
        `[DRY ] ${cadence.padEnd(9)} (${track}): would queue ${picked.drawingNumber ?? ""} "${picked.title}" (${picked.slug}) as pending_approval for ${startsAt.toISOString()} -> ${endsAt.toISOString()}`,
      );
    } else {
      await db.insert(weeklyCyclesTable).values({
        weekKey,
        monthKey: getMonthKey(startsAt),
        track,
        challengeId: picked.id,
        startsAt,
        endsAt,
        status: "pending_approval",
      });
      console.log(
        `[OK  ] ${cadence.padEnd(9)} (${track}): queued ${picked.drawingNumber ?? ""} "${picked.title}" as pending_approval (target: Jan 4, 2027). Approve in /admin when ready.`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
