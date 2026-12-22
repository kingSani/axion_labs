import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import { fail } from "@/lib/challenges/http";
import { getChallengeLeaderboardWithRanks } from "@/lib/badges/queries";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const period = new URL(request.url).searchParams.get("period") === "month" ? "month" : "all";
  const [challenge] = await db
    .select({ id: challengesTable.id })
    .from(challengesTable)
    .where(eq(challengesTable.slug, slug))
    .limit(1);
  if (!challenge) return fail("Challenge not found.", 404);
  return NextResponse.json({ period, entries: await getChallengeLeaderboardWithRanks(challenge.id, period) });
}
