import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { and, eq, lt, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  challengesTable,
  weeklyCyclesTable,
  weeklyPointAwardsTable,
  type WeeklyTrack,
} from "@/db/schema";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import { buildLeaderboard } from "@/lib/challenges/leaderboard";
import { verifiedRecords } from "@/lib/challenges/queries";
import {
  getMonthKey,
  getWeekWindowUtc,
  pickNextPoolDrawing,
  pointsForWeeklyRank,
} from "@/lib/challenges/weekly";

async function isAuthorized(request: Request): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (secret && authHeader === `Bearer ${secret}`) {
    return true;
  }
  const actor = await getAdminActor().catch(() => null);
  return Boolean(actor && canAccessAdmin(actor, "content"));
}

async function runWeeklyRotation(now: Date = new Date()) {
  const window = getWeekWindowUtc(now);
  const currentMonthKey = getMonthKey(now);

  // 1. Close expired active cycles & snapshot their weekly leaderboard points
  const expired = await db
    .select()
    .from(weeklyCyclesTable)
    .where(
      and(
        eq(weeklyCyclesTable.status, "active"),
        lte(weeklyCyclesTable.endsAt, now),
      ),
    );

  let closedCycles = 0;
  let snapshottedAwards = 0;

  for (const cycle of expired) {
    const attempts = await verifiedRecords(cycle.challengeId);
    const inWindow = attempts.filter((a) => {
      if (!a.submittedAt) return false;
      const ts = new Date(a.submittedAt).getTime();
      return ts >= cycle.startsAt.getTime() && ts < cycle.endsAt.getTime();
    });
    const board = buildLeaderboard(inWindow, { period: "all" });

    for (const entry of board) {
      const userId = entry.participantKey.startsWith("u:")
        ? entry.participantKey.slice(2)
        : null;
      const pts = pointsForWeeklyRank(entry.rank, cycle.track);
      await db
        .insert(weeklyPointAwardsTable)
        .values({
          cycleId: cycle.id,
          weekKey: cycle.weekKey,
          monthKey: cycle.monthKey,
          track: cycle.track,
          participantKey: entry.participantKey,
          userId,
          displayName: entry.displayName,
          isGuest: entry.isGuest,
          rank: entry.rank,
          points: pts,
          elapsedMs: entry.elapsedMs,
          releasedToGlobal: false,
        })
        .onConflictDoNothing({
          target: [
            weeklyPointAwardsTable.cycleId,
            weeklyPointAwardsTable.participantKey,
          ],
        });
      snapshottedAwards += 1;
    }

    await db
      .update(weeklyCyclesTable)
      .set({ status: "closed", closedAt: now })
      .where(eq(weeklyCyclesTable.id, cycle.id));

    await db
      .update(challengesTable)
      .set({ isActive: false })
      .where(eq(challengesTable.id, cycle.challengeId));

    closedCycles += 1;
  }

  // 2. End-of-month Global Leaderboard Rollup: release all closed awards from
  // completed previous months (`monthKey < currentMonthKey`).
  const releasedRows = await db
    .update(weeklyPointAwardsTable)
    .set({ releasedToGlobal: true, releasedAt: now })
    .where(
      and(
        eq(weeklyPointAwardsTable.releasedToGlobal, false),
        lt(weeklyPointAwardsTable.monthKey, currentMonthKey),
      ),
    )
    .returning({ id: weeklyPointAwardsTable.id });

  // 3. Ensure this ISO week has an active Standard and Standalone Difficult cycle
  const scheduled: Record<WeeklyTrack, string | null> = {
    standard: null,
    difficult: null,
  };

  for (const track of ["standard", "difficult"] as const) {
    const [existing] = await db
      .select()
      .from(weeklyCyclesTable)
      .where(
        and(
          eq(weeklyCyclesTable.weekKey, window.weekKey),
          eq(weeklyCyclesTable.track, track),
        ),
      )
      .limit(1);

    if (existing) {
      scheduled[track] = existing.challengeId;
      continue;
    }

    const mode = track === "standard" ? "weekly_standard" : "weekly_difficult";
    const candidates = await db
      .select({
        id: challengesTable.id,
        slug: challengesTable.slug,
        calibrated: challengesTable.calibrated,
        lastScheduledAt: challengesTable.lastScheduledAt,
      })
      .from(challengesTable)
      .where(eq(challengesTable.mode, mode));

    const picked = pickNextPoolDrawing(candidates, { requireCalibrated: true });
    if (!picked) {
      scheduled[track] = null;
      continue;
    }

    await db.insert(weeklyCyclesTable).values({
      weekKey: window.weekKey,
      monthKey: window.monthKey,
      track,
      challengeId: picked.id,
      startsAt: window.startsAt,
      endsAt: window.endsAt,
      status: "active",
    });

    await db
      .update(challengesTable)
      .set({ isActive: true, lastScheduledAt: now })
      .where(eq(challengesTable.id, picked.id));

    scheduled[track] = picked.slug;
  }

  revalidatePath("/challenges");
  revalidatePath("/");

  return {
    ok: true,
    weekKey: window.weekKey,
    monthKey: window.monthKey,
    closedCycles,
    snapshottedAwards,
    releasedMonthlyAwards: releasedRows.length,
    scheduled,
  };
}

export async function GET(request: Request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await runWeeklyRotation();
  return NextResponse.json(summary);
}

export async function POST(request: Request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await runWeeklyRotation();
  return NextResponse.json(summary);
}
