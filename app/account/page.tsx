import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { ordersTable, productsTable } from "@/db/schema";
import { getAuth } from "@/lib/auth/server";
import AccountDashboard from "@/app/components/account/AccountDashboard";
import { connection } from "next/server";
import { Suspense } from "react";
import AccountSkeleton from "../components/account/AccountSkeleton";

async function AccountContent() {
  await connection();
  const { data } = await getAuth().getSession();
  const user = data?.user;
  const userId = data?.session?.userId;

  if (!user || !userId) redirect("/auth/signin?next=/account");

  const rows = await db
    .select({
      id: ordersTable.id,
      productTitle: productsTable.title,
      quantity: ordersTable.quantity,
      material: ordersTable.material,
      color: ordersTable.color,
      scalePercent: ordersTable.scalePercent,
      estimatedWeightGrams: ordersTable.estimatedWeightGrams,
      totalKobo: ordersTable.totalKobo,
      status: ordersTable.status,
      paystackReference: ordersTable.paystackReference,
      paymentChannel: ordersTable.paymentChannel,
      paidAt: ordersTable.paidAt,
      createdAt: ordersTable.createdAt,
    })
    .from(ordersTable)
    .innerJoin(productsTable, eq(ordersTable.productId, productsTable.id))
    .where(eq(ordersTable.userId, userId))
    .orderBy(desc(ordersTable.createdAt));

  const orders = rows.map((order) => ({
    ...order,
    estimatedWeightGrams: String(order.estimatedWeightGrams),
    paidAt: order.paidAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
  }));
  return (
    <AccountDashboard
      user={{ name: user.name ?? "", email: user.email ?? "" }}
      orders={orders}
    />
  );
}

export default async function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <AccountContent />
    </Suspense>
  );
}
