import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { and, desc, eq, inArray, lt, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  challengesTable,
  weeklyCyclesTable,
  weeklyPointAwardsTable,
  type WeeklyTrack,
} from "@/db/schema";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import { buildLeaderboard, scaledPoints } from "@/lib/challenges/leaderboard";
import { verifiedRecords } from "@/lib/challenges/queries";
import {
  computeCycleEnd,
  FIRST_CHALLENGE_LAUNCH_UTC,
  getMonthKey,
  makeCycleKey,
  pickNextPoolDrawing,
  pointsForWeeklyRank,
  TRACK_CADENCE_LABEL,
} from "@/lib/challenges/weekly";
import { sendEmail } from "@/lib/email/ses";

async function isAuthorized(request: Request): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (secret && authHeader === `Bearer ${secret}`) {
    return true;
  }
  const actor = await getAdminActor().catch(() => null);
  return Boolean(actor && canAccessAdmin(actor, "content"));
}

async function notifyAdminsApprovalNeeded(
  track: WeeklyTrack,
  challengeTitle: string,
) {
  const raw = process.env.SES_ADMIN_NOTIFY_EMAILS;
  if (!raw) return;
  const recipients = raw
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  if (recipients.length === 0) return;

  const cadence = TRACK_CADENCE_LABEL[track];
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://axelabs.org";
  const adminUrl = `${siteUrl.replace(/\/$/, "")}/admin`;
  await sendEmail({
    to: recipients,
    subject: `[Axion Labs] First ${cadence} challenge ready for manual approval`,
    text: `Your first ${cadence.toLowerCase()} challenge ("${challengeTitle}") is queued and awaiting manual approval.\n\nApprove & launch it in Admin: ${adminUrl}\n\nAll subsequent ${cadence.toLowerCase()} challenges will rotate automatically relative to when you approve this one.`,
    html: `<p>Your first <strong>${cadence}</strong> challenge (<strong>${challengeTitle}</strong>) is queued and awaiting manual approval.</p><p><a href="${adminUrl}">Open Admin Dashboard to Approve &amp; Launch</a></p><p>All subsequent ${cadence.toLowerCase()} challenges will rotate automatically relative to when you approve this one.</p>`,
  }).catch(() => {});
}

async function runChallengeRotation(now: Date = new Date()) {
  const currentMonthKey = getMonthKey(now);

  // 1. Close expired active cycles & snapshot their leaderboard points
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
      const pts = scaledPoints(pointsForWeeklyRank(entry.rank, cycle.track), entry.submittedAt);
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

  // 3. Evaluate each track:
  //    - Standard: bi-weekly (14 days)
  //    - Difficult: monthly (1 calendar month)
  //    First cycle requires manual admin approval (target: first week of Jan 2027).
  //    All subsequent cycles rotate automatically relative to when the first was approved.
  const scheduled: Record<WeeklyTrack, string | null> = {
    standard: null,
    difficult: null,
  };

  for (const track of ["standard", "difficult"] as const) {
    // Active cycle still in its window -> leave untouched
    const [active] = await db
      .select()
      .from(weeklyCyclesTable)
      .where(
        and(
          eq(weeklyCyclesTable.track, track),
          eq(weeklyCyclesTable.status, "active"),
        ),
      )
      .limit(1);

    if (active) {
      scheduled[track] = `active (${active.weekKey})`;
      continue;
    }

    // Pending manual approval -> wait for admin action
    const [pending] = await db
      .select()
      .from(weeklyCyclesTable)
      .where(
        and(
          eq(weeklyCyclesTable.track, track),
          eq(weeklyCyclesTable.status, "pending_approval"),
        ),
      )
      .limit(1);

    if (pending) {
      scheduled[track] = `pending_approval (${pending.weekKey})`;
      continue;
    }

    // Check if this track has ever launched before (has at least one closed cycle)
    const [lastClosed] = await db
      .select()
      .from(weeklyCyclesTable)
      .where(
        and(
          eq(weeklyCyclesTable.track, track),
          inArray(weeklyCyclesTable.status, ["closed"]),
        ),
      )
      .orderBy(desc(weeklyCyclesTable.endsAt))
      .limit(1);

    const mode = track === "standard" ? "weekly_standard" : "weekly_difficult";
    const candidates = await db
      .select({
        id: challengesTable.id,
        slug: challengesTable.slug,
        title: challengesTable.title,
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

    if (!lastClosed) {
      // First-ever cycle for this track -> wait until first week of Jan 2027,
      // then queue as `pending_approval` and prompt admins.
      if (now < FIRST_CHALLENGE_LAUNCH_UTC) {
        scheduled[track] = "waiting_for_jan_2027";
        continue;
      }

      const startsAt = FIRST_CHALLENGE_LAUNCH_UTC;
      const endsAt = computeCycleEnd(startsAt, track);
      const weekKey = makeCycleKey(startsAt, track);

      await db.insert(weeklyCyclesTable).values({
        weekKey,
        monthKey: getMonthKey(startsAt),
        track,
        challengeId: picked.id,
        startsAt,
        endsAt,
        status: "pending_approval",
      });

      await notifyAdminsApprovalNeeded(track, picked.title);
      scheduled[track] = `queued_for_approval:${picked.slug}`;
      continue;
    }

    // Subsequent cycle: auto-launch immediately relative to previous cycle's endsAt
    // (which itself is anchored to when the first challenge was manually approved).
    let startsAt = new Date(lastClosed.endsAt);
    let endsAt = computeCycleEnd(startsAt, track);
    if (endsAt <= now) {
      // Fallback if cron was offline for more than an entire period
      startsAt = now;
      endsAt = computeCycleEnd(startsAt, track);
    }

    let weekKey = makeCycleKey(startsAt, track);
    const [collision] = await db
      .select({ id: weeklyCyclesTable.id })
      .from(weeklyCyclesTable)
      .where(
        and(
          eq(weeklyCyclesTable.weekKey, weekKey),
          eq(weeklyCyclesTable.track, track),
        ),
      )
      .limit(1);
    if (collision) {
      weekKey = `${weekKey}-${Math.floor(now.getTime() / 1000)}`;
    }

    await db.insert(weeklyCyclesTable).values({
      weekKey,
      monthKey: getMonthKey(startsAt),
      track,
      challengeId: picked.id,
      startsAt,
      endsAt,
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
    checkedAt: now.toISOString(),
    monthKey: currentMonthKey,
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
  const summary = await runChallengeRotation();
  return NextResponse.json(summary);
}

export async function POST(request: Request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await runChallengeRotation();
  return NextResponse.json(summary);
}
