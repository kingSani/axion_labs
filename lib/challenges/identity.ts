import "server-only";
import { getAuth } from "@/lib/auth/server";
import { getGuestToken } from "./guest";

export type Participant =
  | { kind: "user"; userId: string; name: string; key: string }
  | { kind: "guest"; guestToken: string | null; key: string | null };

/** Resolves the caller: signed-in user first, otherwise guest (cookie may not exist yet). */
export async function resolveParticipant(): Promise<Participant> {
  const { data } = await getAuth().getSession();
  const userId = data?.session?.userId;
  if (userId) {
    return { kind: "user", userId, name: data?.user?.name?.trim() || "Member", key: `u:${userId}` };
  }
  const guestToken = await getGuestToken();
  return { kind: "guest", guestToken, key: guestToken ? `g:${guestToken}` : null };
}
