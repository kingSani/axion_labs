import "server-only";
import { and, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable } from "@/db/schema";
import { resolveParticipant, type Participant } from "./identity";

export function ownerWhere(p: Participant): SQL | null {
  if (p.kind === "user") return eq(attemptsTable.userId, p.userId);
  return p.guestToken ? eq(attemptsTable.guestToken, p.guestToken) : null;
}

/** Loads an attempt only if the caller owns it. Returns null otherwise (treat as 404). */
export async function loadOwnedAttempt(id: string) {
  const participant = await resolveParticipant();
  const owner = ownerWhere(participant);
  if (!owner) return null;
  const [attempt] = await db
    .select()
    .from(attemptsTable)
    .where(and(eq(attemptsTable.id, id), owner))
    .limit(1);
  return attempt ?? null;
}

export const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
