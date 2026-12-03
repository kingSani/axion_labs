import "server-only";
import { auth } from "@/lib/auth/server";

/** Moderators are listed in ADMIN_EMAILS (comma separated). */
export async function getCaller() {
  const { data } = await auth.getSession();
  const userId = data?.session?.userId ?? null;
  const email = data?.user?.email?.toLowerCase() ?? "";
  const name = data?.user?.name?.trim() || "Member";
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return { userId, name, isAdmin: !!email && admins.includes(email) };
}
