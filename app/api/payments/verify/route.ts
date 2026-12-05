import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getAuth } from "@/lib/auth/server";
import { db } from "@/db";
import { ordersTable } from "@/db/schema";

export async function POST(request: Request) {
  const { data } = await getAuth().getSession();
  const userId = data?.session?.userId;

  if (!userId) {
    return NextResponse.json({ error: "Sign in to verify this order." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | { reference?: string }
    | null;
  const reference = body?.reference?.trim();

  if (!reference || !/^AXN-[A-Za-z0-9_-]{10,40}$/.test(reference)) {
    return NextResponse.json({ error: "Invalid payment reference." }, { status: 400 });
  }

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.paystackReference, reference))
    .limit(1);

  if (!order || order.userId !== userId) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (order.status === "paid") {
    return NextResponse.json({ success: true, orderId: order.id });
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ error: "Payments are not configured." }, { status: 503 });
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
      cache: "no-store",
    },
  );

  const verification = (await response.json().catch(() => null)) as
    | {
        status?: boolean;
        data?: {
          status?: string;
          reference?: string;
          amount?: number;
          currency?: string;
          channel?: string;
          paid_at?: string;
        };
      }
    | null;

  const payment = verification?.data;
  const valid =
    response.ok &&
    verification?.status === true &&
    payment?.status === "success" &&
    payment.reference === order.paystackReference &&
    payment.amount === order.totalKobo &&
    payment.currency === "NGN";

  if (!valid) {
    return NextResponse.json(
      { success: false, error: "Payment has not been confirmed." },
      { status: 402 },
    );
  }

  await db
    .update(ordersTable)
    .set({
      status: "paid",
      paymentChannel: payment.channel ?? null,
      paidAt: payment.paid_at ? new Date(payment.paid_at) : new Date(),
      updatedAt: new Date(),
    })
    .where(eq(ordersTable.id, order.id));

  return NextResponse.json({ success: true, orderId: order.id });
}
