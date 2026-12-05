import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adminRolesTable, type StaffRole } from "@/db/schema";
import { getAuth } from "@/lib/auth/server";

export type AdminRole = "admin" | StaffRole;
export type AdminScope = "operations" | "content" | "team" | "site";

export type AdminActor = {
  userId: string;
  name: string;
  email: string;
  role: AdminRole;
};

const fullAdminEmails = () =>
  [process.env.SUPER_ADMIN_EMAILS, process.env.ADMIN_EMAILS]
    .filter(Boolean)
    .flatMap((value) => value!.split(","))
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

export async function getStaffRole(userId: string, email: string): Promise<AdminRole | null> {
  if (fullAdminEmails().includes(email.trim().toLowerCase())) return "admin";

  const [staff] = await db
    .select({ role: adminRolesTable.role })
    .from(adminRolesTable)
    .where(eq(adminRolesTable.userId, userId))
    .limit(1);

  return staff?.role ?? null;
}

export async function getAdminActor(): Promise<AdminActor | null> {
  const { data } = await getAuth().getSession();
  const userId = data?.session?.userId;
  const email = data?.user?.email?.trim().toLowerCase();
  if (!userId || !email) return null;

  const role = await getStaffRole(userId, email);
  if (!role) return null;

  return {
    userId,
    email,
    name: data.user?.name?.trim() || "Axion staff",
    role,
  };
}

export function canAccessAdmin(actor: AdminActor, scope: AdminScope): boolean {
  if (actor.role === "admin") return true;
  if (scope === "operations") return actor.role === "operations";
  if (scope === "content") return actor.role === "content";
  return false;
}
