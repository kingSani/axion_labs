#!/usr/bin/env python3
"""
Axion Labs — Installer script for Bi-weekly Standard & Monthly Difficult
automated challenge scheduling with first-launch manual approval gate.

What this installer does:
1. Updates `lib/challenges/weekly.ts` & `lib/challenges/weekly.test.ts`:
   - Standard track: bi-weekly (14 days) relative to approval time.
   - Difficult track: monthly (1 calendar month) relative to approval time.
   - First launch target: Monday, January 4, 2027 08:00 UTC (09:00 WAT, first
     week of January 2027), requiring manual admin approval before going live.
2. Updates `app/api/cron/rotate-weekly-challenges/route.ts` & `vercel.json`:
   - Switches Vercel Cron to daily (`0 0 * * *`) so relative cadences rotate
     promptly regardless of which day the first challenge is approved.
   - First cycle per track queues as `pending_approval` and emails admins via
     Amazon SES (`SES_ADMIN_NOTIFY_EMAILS`) instead of auto-launching.
   - Subsequent cycles auto-rotate with no manual approval, anchored to the
     previous cycle's `endsAt` (strictly relative to first approval time).
3. Creates `app/api/admin/weekly-cycles/route.ts` and
   `app/admin/ChallengeSchedulePanel.tsx` and wires it into
   `app/admin/AdminDashboard.tsx` so admins can Approve & Launch (or swap the
   drawing) for pending first cycles and monitor active cycles.
4. Updates `app/challenges/page.tsx` copy for Bi-weekly Standard & Monthly
   Difficult tracks.
5. Creates `scripts/schedule-initial-challenges.ts` (using
   `@neondatabase/serverless` over HTTPS) and adds `"schedule:initial"` to
   `package.json`.

Run from the root of your `axion_labs` repository:
    python3 install_biweekly_monthly_schedule.py
    npm run schedule:initial -- --dry-run
    npm run schedule:initial
    npm test && npm run lint && npm run build
"""

import json
from pathlib import Path
import sys

ROOT = Path.cwd()

FILES: dict[str, str] = {}

FILES["lib/challenges/weekly.ts"] = r'''// Pure automated challenge scheduling (bi-weekly standard, monthly difficult)
// & end-of-month global leaderboard rollup helpers.

import { pointsForRank } from "./leaderboard";

export type WeeklyTrack = "standard" | "difficult";

export type PoolCandidate = {
  id: string;
  slug: string;
  calibrated: boolean;
  lastScheduledAt: Date | string | null;
};

/** Bi-weekly cadence for Standard track (14 days). */
export const STANDARD_CADENCE_DAYS = 14;

/**
 * Target start for the very first scheduled challenges:
 * Monday, January 4, 2027 at 08:00 UTC (09:00 WAT — first week of January 2027).
 * The first cycle per track always waits for manual admin approval before going live.
 */
export const FIRST_CHALLENGE_LAUNCH_UTC = new Date("2027-01-04T08:00:00.000Z");

export const TRACK_CADENCE_LABEL: Record<WeeklyTrack, string> = {
  standard: "Bi-weekly",
  difficult: "Monthly",
};

/** ISO-8601 week key in UTC, e.g. "2026-W52". */
export function getIsoWeekKey(date: Date = new Date()): string {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/** Calendar month key in UTC, e.g. "2027-01". */
export function getMonthKey(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** UTC date stamp "YYYY-MM-DD". */
export function getUtcDateStamp(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Adds one calendar month in UTC while preserving time-of-day and clamping
 * end-of-month dates (e.g. Jan 31 -> Feb 28/29).
 */
export function addOneMonthUtc(date: Date): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const targetYear = month === 11 ? year + 1 : year;
  const targetMonth = (month + 1) % 12;
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      clampedDay,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

/**
 * Computes the end timestamp of a cycle relative to its start/approval time:
 * - Standard track: +14 days (bi-weekly)
 * - Difficult track: +1 calendar month (monthly)
 */
export function computeCycleEnd(startsAt: Date, track: WeeklyTrack): Date {
  if (track === "difficult") {
    return addOneMonthUtc(startsAt);
  }
  return new Date(startsAt.getTime() + STANDARD_CADENCE_DAYS * 86_400_000);
}

/**
 * Unique cycle key stored in `weekly_cycles.week_key`:
 * e.g. "biweekly-2027-01-04" or "monthly-2027-01-04".
 */
export function makeCycleKey(startsAt: Date, track: WeeklyTrack): string {
  const prefix = track === "difficult" ? "monthly" : "biweekly";
  return `${prefix}-${getUtcDateStamp(startsAt)}`;
}

/** Legacy helper retained for compatibility with existing callers/tests. */
export function getWeekWindowUtc(date: Date = new Date()): {
  weekKey: string;
  monthKey: string;
  startsAt: Date;
  endsAt: Date;
} {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  const monday = new Date(d.getTime() - (dayNum - 1) * 86_400_000);
  const nextMonday = new Date(monday.getTime() + 7 * 86_400_000);
  return {
    weekKey: getIsoWeekKey(monday),
    monthKey: getMonthKey(monday),
    startsAt: monday,
    endsAt: nextMonday,
  };
}

/**
 * Picks the next challenge drawing at random from the pool while guaranteeing
 * every calibrated drawing is cycled before any repeats:
 *  1. Filters to calibrated drawings only (unless `requireCalibrated: false`).
 *  2. Prefers never-used drawings (`lastScheduledAt === null`); once all have
 *     been used, prefers the oldest `lastScheduledAt` tier.
 *  3. Selects uniformly at random within the eligible tier.
 */
export function pickNextPoolDrawing<T extends PoolCandidate>(
  candidates: T[],
  options: { requireCalibrated?: boolean; rng?: () => number } = {},
): T | null {
  const { requireCalibrated = true, rng = Math.random } = options;
  const eligible = requireCalibrated
    ? candidates.filter((c) => c.calibrated)
    : [...candidates];
  if (eligible.length === 0) return null;

  const neverUsed = eligible.filter((c) => c.lastScheduledAt === null);
  if (neverUsed.length > 0) {
    const idx = Math.floor(rng() * neverUsed.length);
    return neverUsed[Math.min(idx, neverUsed.length - 1)];
  }

  // All drawings have been used at least once: pick randomly among the oldest half
  // (at least 1) so rotation remains non-deterministic without immediate repeats.
  const sorted = [...eligible].sort((a, b) => {
    const ta = new Date(a.lastScheduledAt as Date | string).getTime();
    const tb = new Date(b.lastScheduledAt as Date | string).getTime();
    return ta - tb;
  });
  const poolSize = Math.max(1, Math.ceil(sorted.length / 2));
  const tier = sorted.slice(0, poolSize);
  const idx = Math.floor(rng() * tier.length);
  return tier[Math.min(idx, tier.length - 1)];
}

/**
 * Challenge cycle leaderboard points:
 * - Standard (bi-weekly) track: base pointsForRank (100, 80, 65, 55, ...)
 * - Difficult (monthly) track: 1.5x multiplier (150, 120, 98, 83, ...)
 */
export function pointsForWeeklyRank(rank: number, track: WeeklyTrack): number {
  const base = pointsForRank(rank);
  return track === "difficult" ? Math.round(base * 1.5) : base;
}

/** True when a monthly award's monthKey is strictly before the current month. */
export function isMonthReadyForGlobalRelease(
  awardMonthKey: string,
  now: Date = new Date(),
): boolean {
  return awardMonthKey < getMonthKey(now);
}
'''

FILES["lib/challenges/weekly.test.ts"] = r'''import assert from "node:assert/strict";
import test from "node:test";
import { buildGlobalLeaderboard } from "./leaderboard";
import {
  addOneMonthUtc,
  computeCycleEnd,
  getIsoWeekKey,
  getWeekWindowUtc,
  isMonthReadyForGlobalRelease,
  makeCycleKey,
  pickNextPoolDrawing,
  pointsForWeeklyRank,
} from "./weekly";

test("getIsoWeekKey and getWeekWindowUtc compute clean Monday-to-Monday UTC windows", () => {
  const sun = new Date("2026-12-27T21:30:00Z");
  const win = getWeekWindowUtc(sun);
  assert.equal(win.weekKey, "2026-W52");
  assert.equal(win.startsAt.toISOString(), "2026-12-21T00:00:00.000Z");
  assert.equal(win.endsAt.toISOString(), "2026-12-28T00:00:00.000Z");
  assert.equal(getIsoWeekKey(new Date("2026-12-28T00:00:00Z")), "2026-W53");
});

test("computeCycleEnd schedules bi-weekly (14d) for standard and 1 calendar month for difficult", () => {
  const approvedAt = new Date("2027-01-05T10:30:00.000Z");
  assert.equal(
    computeCycleEnd(approvedAt, "standard").toISOString(),
    "2027-01-19T10:30:00.000Z",
  );
  assert.equal(
    computeCycleEnd(approvedAt, "difficult").toISOString(),
    "2027-02-05T10:30:00.000Z",
  );
  // End-of-month clamping: Jan 31 -> Feb 28 (non-leap year 2027)
  assert.equal(
    addOneMonthUtc(new Date("2027-01-31T08:00:00.000Z")).toISOString(),
    "2027-02-28T08:00:00.000Z",
  );
  assert.equal(makeCycleKey(approvedAt, "standard"), "biweekly-2027-01-05");
  assert.equal(makeCycleKey(approvedAt, "difficult"), "monthly-2027-01-05");
});

test("pickNextPoolDrawing only selects calibrated drawings and exhausts unused items before repeating", () => {
  const pool = [
    { id: "1", slug: "a", calibrated: false, lastScheduledAt: null },
    { id: "2", slug: "b", calibrated: true, lastScheduledAt: "2026-12-01T00:00:00Z" },
    { id: "3", slug: "c", calibrated: true, lastScheduledAt: null },
  ];

  const picked = pickNextPoolDrawing(pool, { rng: () => 0.5 });
  assert.equal(picked?.id, "3");

  // Once all calibrated drawings have been used, picks from oldest tier
  const usedPool = [
    { id: "2", slug: "b", calibrated: true, lastScheduledAt: "2026-12-01T00:00:00Z" },
    { id: "3", slug: "c", calibrated: true, lastScheduledAt: "2026-12-15T00:00:00Z" },
  ];
  const next = pickNextPoolDrawing(usedPool, { rng: () => 0.0 });
  assert.equal(next?.id, "2");
});

test("pointsForWeeklyRank awards 1.5x for standalone difficult challenges and monthly release checks month boundary", () => {
  assert.equal(pointsForWeeklyRank(1, "standard"), 100);
  assert.equal(pointsForWeeklyRank(1, "difficult"), 150);
  assert.equal(pointsForWeeklyRank(2, "difficult"), 120);

  assert.equal(
    isMonthReadyForGlobalRelease("2026-11", new Date("2026-12-01T00:01:00Z")),
    true,
  );
  assert.equal(
    isMonthReadyForGlobalRelease("2026-12", new Date("2026-12-27T21:00:00Z")),
    false,
  );
});

test("buildGlobalLeaderboard rolls up released end-of-month weekly awards alongside gallery & standalone challenge points", () => {
  const board = buildGlobalLeaderboard([], {
    releasedWeeklyAwards: [
      {
        participantKey: "u:alice",
        displayName: "Alice",
        isGuest: false,
        points: 150,
        elapsedMs: 120_000,
        releasedAt: "2026-12-01T00:00:00Z",
      },
      {
        participantKey: "u:alice",
        displayName: "Alice",
        isGuest: false,
        points: 100,
        elapsedMs: 90_000,
        releasedAt: "2026-12-01T00:00:00Z",
      },
      {
        participantKey: "u:bob",
        displayName: "Bob",
        isGuest: false,
        points: 80,
        elapsedMs: 100_000,
        releasedAt: "2026-12-01T00:00:00Z",
      },
    ],
  });

  assert.equal(board.length, 2);
  assert.equal(board[0].displayName, "Alice");
  assert.equal(board[0].points, 250);
  assert.equal(board[0].challengesCompleted, 2);
  assert.equal(board[1].displayName, "Bob");
  assert.equal(board[1].points, 80);
});
'''

FILES["app/api/cron/rotate-weekly-challenges/route.ts"] = r'''import { NextResponse } from "next/server";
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
import { buildLeaderboard } from "@/lib/challenges/leaderboard";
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
'''

FILES["app/api/admin/weekly-cycles/route.ts"] = r'''import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  challengesTable,
  weeklyCyclesTable,
  type WeeklyTrack,
} from "@/db/schema";
import { canAccessAdmin, getAdminActor } from "@/lib/admin/access";
import {
  computeCycleEnd,
  getMonthKey,
  makeCycleKey,
  pickNextPoolDrawing,
  TRACK_CADENCE_LABEL,
} from "@/lib/challenges/weekly";

async function requireContentAdmin() {
  const actor = await getAdminActor().catch(() => null);
  if (!actor || !canAccessAdmin(actor, "content")) {
    return null;
  }
  return actor;
}

export async function GET() {
  if (!(await requireContentAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select({
      cycle: weeklyCyclesTable,
      challenge: {
        id: challengesTable.id,
        slug: challengesTable.slug,
        title: challengesTable.title,
        drawingNumber: challengesTable.drawingNumber,
        targetMassG: challengesTable.targetMassG,
        material: challengesTable.material,
        calibrated: challengesTable.calibrated,
      },
    })
    .from(weeklyCyclesTable)
    .innerJoin(
      challengesTable,
      eq(weeklyCyclesTable.challengeId, challengesTable.id),
    )
    .where(inArray(weeklyCyclesTable.status, ["pending_approval", "active"]))
    .orderBy(desc(weeklyCyclesTable.createdAt));

  const tracks: Record<
    WeeklyTrack,
    {
      cadence: string;
      cycle: (typeof rows)[number]["cycle"] | null;
      challenge: (typeof rows)[number]["challenge"] | null;
    }
  > = {
    standard: { cadence: TRACK_CADENCE_LABEL.standard, cycle: null, challenge: null },
    difficult: { cadence: TRACK_CADENCE_LABEL.difficult, cycle: null, challenge: null },
  };

  for (const row of rows) {
    const t = row.cycle.track;
    if (!tracks[t].cycle) {
      tracks[t].cycle = row.cycle;
      tracks[t].challenge = row.challenge;
    }
  }

  return NextResponse.json({ tracks });
}

export async function POST(request: Request) {
  if (!(await requireContentAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    action?: "approve" | "reroll";
    cycleId?: string;
  } | null;

  if (!body?.cycleId || (body.action !== "approve" && body.action !== "reroll")) {
    return NextResponse.json(
      { error: "Provide `cycleId` and `action` ('approve' or 'reroll')." },
      { status: 400 },
    );
  }

  const [cycle] = await db
    .select()
    .from(weeklyCyclesTable)
    .where(eq(weeklyCyclesTable.id, body.cycleId))
    .limit(1);

  if (!cycle) {
    return NextResponse.json({ error: "Cycle not found." }, { status: 404 });
  }
  if (cycle.status !== "pending_approval") {
    return NextResponse.json(
      { error: "Only cycles awaiting manual approval can be modified here." },
      { status: 409 },
    );
  }

  if (body.action === "reroll") {
    const mode =
      cycle.track === "standard" ? "weekly_standard" : "weekly_difficult";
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

    const otherCandidates = candidates.filter((c) => c.id !== cycle.challengeId);
    const picked =
      pickNextPoolDrawing(otherCandidates.length > 0 ? otherCandidates : candidates, {
        requireCalibrated: true,
      });

    if (!picked) {
      return NextResponse.json(
        { error: "No calibrated drawings available in this pool." },
        { status: 409 },
      );
    }

    await db
      .update(weeklyCyclesTable)
      .set({ challengeId: picked.id })
      .where(eq(weeklyCyclesTable.id, cycle.id));

    return NextResponse.json({
      ok: true,
      action: "reroll",
      cycleId: cycle.id,
      challengeTitle: picked.title,
      challengeSlug: picked.slug,
    });
  }

  // Approve & launch immediately; anchor endsAt relative to approval time.
  const now = new Date();
  const endsAt = computeCycleEnd(now, cycle.track);
  let weekKey = makeCycleKey(now, cycle.track);

  const [collision] = await db
    .select({ id: weeklyCyclesTable.id })
    .from(weeklyCyclesTable)
    .where(
      and(
        eq(weeklyCyclesTable.weekKey, weekKey),
        eq(weeklyCyclesTable.track, cycle.track),
      ),
    )
    .limit(1);
  if (collision && collision.id !== cycle.id) {
    weekKey = `${weekKey}-${Math.floor(now.getTime() / 1000)}`;
  }

  await db
    .update(weeklyCyclesTable)
    .set({
      weekKey,
      monthKey: getMonthKey(now),
      startsAt: now,
      endsAt,
      status: "active",
    })
    .where(eq(weeklyCyclesTable.id, cycle.id));

  await db
    .update(challengesTable)
    .set({ isActive: true, lastScheduledAt: now })
    .where(eq(challengesTable.id, cycle.challengeId));

  revalidatePath("/challenges");
  revalidatePath("/");

  return NextResponse.json({
    ok: true,
    action: "approve",
    cycleId: cycle.id,
    track: cycle.track,
    startsAt: now.toISOString(),
    endsAt: endsAt.toISOString(),
  });
}
'''

FILES["app/admin/ChallengeSchedulePanel.tsx"] = r'''"use client";

import { useCallback, useEffect, useState } from "react";

type TrackState = {
  cadence: string;
  cycle: {
    id: string;
    weekKey: string;
    track: "standard" | "difficult";
    startsAt: string;
    endsAt: string;
    status: string;
  } | null;
  challenge: {
    id: string;
    slug: string;
    title: string;
    drawingNumber: string | null;
    targetMassG: string;
    material: string;
    calibrated: boolean;
  } | null;
};

type ScheduleResponse = {
  tracks: {
    standard: TrackState;
    difficult: TrackState;
  };
};

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default function ChallengeSchedulePanel({
  onUpdated,
}: {
  onUpdated?: () => void;
}) {
  const [data, setData] = useState<ScheduleResponse | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/weekly-cycles", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as ScheduleResponse;
      setData(json);
    } catch {
      // Ignore transient load error
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/weekly-cycles", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ScheduleResponse | null) => {
        if (active && json) setData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function runAction(cycleId: string, action: "approve" | "reroll") {
    setBusyId(cycleId);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/weekly-cycles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cycleId, action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Action failed.");
      if (action === "approve") {
        setMsg(
          `Approved & launched! Auto-rotation is now active until ${fmtDate(json.endsAt)}.`,
        );
      } else {
        setMsg(`Swapped queued drawing to "${json.challengeTitle}".`);
      }
      await load();
      onUpdated?.();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update schedule.");
    } finally {
      setBusyId(null);
    }
  }

  if (!data) return null;

  const cards: { key: "standard" | "difficult"; heading: string; state: TrackState }[] = [
    { key: "standard", heading: "Bi-weekly Standard Track", state: data.tracks.standard },
    { key: "difficult", heading: "Monthly Difficult Track", state: data.tracks.difficult },
  ];

  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-orange-500">
            Automated Challenge Schedule
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            First launch requires manual approval. Every subsequent cycle rotates automatically relative to your approval time.
          </p>
        </div>
      </div>

      {msg && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          {msg}
        </p>
      )}
      {err && (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {err}
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {cards.map(({ key, heading, state }) => {
          const { cycle, challenge } = state;
          const isPending = cycle?.status === "pending_approval";
          const isActive = cycle?.status === "active";

          return (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {heading}
                </span>
                {isPending ? (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    Needs approval
                  </span>
                ) : isActive ? (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    Live
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    Not queued
                  </span>
                )}
              </div>

              {cycle && challenge ? (
                <div className="mt-2 space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {challenge.drawingNumber ? `${challenge.drawingNumber} · ` : ""}
                    {challenge.title}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {challenge.material} · {Number(challenge.targetMassG)} g
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isPending
                      ? `Target launch: ${fmtDate(cycle.startsAt)} (waits for your click)`
                      : `Auto-rotates: ${fmtDate(cycle.endsAt)}`}
                  </p>
                  {isPending && (
                    <div className="flex flex-wrap gap-2 pt-1.5">
                      <button
                        type="button"
                        disabled={busyId === cycle.id}
                        onClick={() => void runAction(cycle.id, "approve")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {busyId === cycle.id ? "Launching…" : "Approve & Launch Now"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === cycle.id}
                        onClick={() => void runAction(cycle.id, "reroll")}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-orange-400 hover:text-orange-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        Swap drawing
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Run <code>npm run schedule:initial</code> or wait for Jan 4, 2027 to queue the first drawing.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
'''

FILES["vercel.json"] = r'''{
  "crons": [
    {
      "path": "/api/cron/rotate-weekly-challenges",
      "schedule": "0 0 * * *"
    }
  ]
}
'''

FILES["scripts/schedule-initial-challenges.ts"] = r'''/**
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
'''


def patch_admin_dashboard() -> None:
    target = ROOT / "app/admin/AdminDashboard.tsx"
    if not target.exists():
        print("Note: app/admin/AdminDashboard.tsx not found; skipping.")
        return

    src = target.read_text(encoding="utf-8")
    changed = False

    imp = 'import ChallengeSchedulePanel from "./ChallengeSchedulePanel";\n'
    if imp not in src:
        anchor = '"use client";\n'
        if anchor in src:
            src = src.replace(anchor, anchor + "\n" + imp, 1)
            changed = True

    old_btn = '{rotatingWeekly ? "Rotating…" : "Rotate weekly now"}'
    new_btn = '{rotatingWeekly ? "Checking…" : "Check / rotate schedule"}'
    if old_btn in src:
        src = src.replace(old_btn, new_btn, 1)
        changed = True

    panel_jsx = (
        '\n          {resource === "challenges" && (\n'
        '            <ChallengeSchedulePanel onUpdated={() => setReloadCount((value) => value + 1)} />\n'
        '          )}\n'
    )
    if "<ChallengeSchedulePanel" not in src:
        marker = '{error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">{error}</p>}'
        if marker in src:
            src = src.replace(marker, marker + panel_jsx, 1)
            changed = True

    if changed:
        target.write_text(src, encoding="utf-8")
        print("Updated app/admin/AdminDashboard.tsx (wired ChallengeSchedulePanel)")
    else:
        print("Already up to date: app/admin/AdminDashboard.tsx")


def patch_challenges_page() -> None:
    target = ROOT / "app/challenges/page.tsx"
    if not target.exists():
        print("Note: app/challenges/page.tsx not found; skipping.")
        return

    src = target.read_text(encoding="utf-8")
    replacements = [
        ("New drawings every Monday", "Bi-weekly & monthly rotations"),
        ("This week&apos;s challenges", "Active scheduled challenges"),
        (
            "Weekly points roll into the global board at month-end",
            "Challenge points roll into the global board at month-end",
        ),
        ("Weekly Pick · Beginner / Mid", "Bi-Weekly Pick · Beginner / Mid"),
        ("Difficult Track · 1.5× Points", "Monthly Difficult · 1.5× Points"),
        (
            "Weekly challenge points roll in at the end of every month.",
            "Scheduled challenge points roll in at the end of every month.",
        ),
    ]
    changed = False
    for old, new in replacements:
        if old in src:
            src = src.replace(old, new)
            changed = True

    if changed:
        target.write_text(src, encoding="utf-8")
        print("Updated app/challenges/page.tsx (bi-weekly & monthly cadence copy)")
    else:
        print("Already up to date: app/challenges/page.tsx")


def update_package_json() -> None:
    pkg_path = ROOT / "package.json"
    if not pkg_path.exists():
        print("Note: package.json not found; skipping script registration.")
        return
    pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
    scripts = pkg.setdefault("scripts", {})
    cmd = "tsx scripts/schedule-initial-challenges.ts"
    if scripts.get("schedule:initial") == cmd:
        print("Already up to date: package.json (schedule:initial)")
        return
    scripts["schedule:initial"] = cmd
    pkg_path.write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")
    print("Updated package.json (added `schedule:initial` script)")


def main() -> None:
    if not (ROOT / "lib/challenges/weekly.ts").exists():
        print(
            "Error: run this script from the root of your `axion_labs` repository.",
            file=sys.stderr,
        )
        sys.exit(1)

    for rel_path, content in FILES.items():
        dest = ROOT / rel_path
        dest.parent.mkdir(parents=True, exist_ok=True)
        existed = dest.exists()
        dest.write_text(content, encoding="utf-8")
        print(f"{'Updated' if existed else 'Created'} {rel_path}")

    patch_admin_dashboard()
    patch_challenges_page()
    update_package_json()

    print("\nDone! Next steps:")
    print("  1. Make sure drawings are calibrated first:  npm run calibrate:drawings")
    print("  2. Preview initial Jan 2027 queue:           npm run schedule:initial -- --dry-run")
    print("  3. Queue first challenges (pending approval): npm run schedule:initial")
    print("  4. Run tests & build:                        npm test && npm run lint && npm run build")


if __name__ == "__main__":
    main()
