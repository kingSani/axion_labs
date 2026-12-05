import "server-only";
import { getAuth } from "@/lib/auth/server";
import { canAccessAdmin, getStaffRole } from "@/lib/admin/access";

/** Full admins and content sub-admins can moderate community submissions. */
export async function getCaller() {
  const { data } = await getAuth().getSession();
  const userId = data?.session?.userId ?? null;
  const email = data?.user?.email?.toLowerCase() ?? "";
  const name = data?.user?.name?.trim() || "Member";
  const role = userId && email ? await getStaffRole(userId, email) : null;
  const isAdmin = !!role && canAccessAdmin({ userId: userId!, email, name, role }, "content");
  return { userId, name, role, isAdmin };
}
