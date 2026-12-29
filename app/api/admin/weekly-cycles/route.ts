import { NextResponse } from "next/server";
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
