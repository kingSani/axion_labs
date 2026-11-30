import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable } from "@/db/schema";
import { clearGuestToken, getGuestToken } from "@/lib/challenges/guest";
import { resolveParticipant } from "@/lib/challenges/identity";
import { fail } from "@/lib/challenges/http";

// Call after sign-in/sign-up: moves this browser's guest attempts onto the account.
export async function POST() {
  const participant = await resolveParticipant();
  if (participant.kind !== "user") return fail("Sign in to claim your attempts.", 401);

  const guestToken = await getGuestToken();
  if (!guestToken) return NextResponse.json({ claimed: 0 });

  const claimed = await db
    .update(attemptsTable)
    .set({ userId: participant.userId, guestToken: null, displayName: participant.name })
    .where(eq(attemptsTable.guestToken, guestToken))
    .returning({ id: attemptsTable.id });

  await clearGuestToken();
  return NextResponse.json({ claimed: claimed.length });
}
