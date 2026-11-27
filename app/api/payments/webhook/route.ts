import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ordersTable } from "@/db/schema";

type PaystackWebhookEvent = {
  event?: string;
  data?: {
    reference?: string;
    amount?: number;
    currency?: string;
    channel?: string;
    paid_at?: string;
  };
};

export async function POST(request: Request) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  const signature = request.headers.get("x-paystack-signature");

  if (!secretKey || !signature) {
    return NextResponse.json(
      { error: "Unauthorized webhook." },
      { status: 401 },
    );
  }

  const rawBody = await request.text();
  const expected = createHmac("sha512", secretKey).update(rawBody).digest();
  let received: Buffer;

  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: PaystackWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PaystackWebhookEvent;
  } catch {
    return NextResponse.json(
      { error: "Invalid event payload." },
      { status: 400 },
    );
  }

  if (event.event !== "charge.success" || !event.data?.reference) {
    return NextResponse.json({ received: true });
  }

  const reference = event.data?.reference;

  if (event.event !== "charge.success" || !event.data || !reference) {
    return NextResponse.json({ received: true });
  }

  const payment = event.data;
  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.paystackReference, reference))
    .limit(1);
  if (!order) {
    // Acknowledge unknown references so Paystack does not retry indefinitely.
    return NextResponse.json({ received: true });
  }

  // Never mark an order paid from the event name alone.
  if (
    payment.amount !== order.totalKobo ||
    payment.currency !== "NGN" ||
    order.status === "paid"
  ) {
    return NextResponse.json({ received: true });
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

  return NextResponse.json({ received: true });
}
