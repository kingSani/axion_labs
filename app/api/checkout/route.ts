import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getAuth } from "@/lib/auth/server";
import { db } from "@/db";
import { ordersTable, productsTable } from "@/db/schema";
import { estimatePrintPrice } from "@/lib/pricing";
import { checkoutSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const { data } = await getAuth().getSession();
  const userId = data?.session?.userId;
  const email = data?.user?.email;

  if (!userId || !email) {
    return NextResponse.json({ error: "Sign in before checkout." }, { status: 401 });
  }

  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order details." }, { status: 400 });
  }

  const input = parsed.data;
  const [product] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, input.productId))
    .limit(1);

  if (!product || !product.published) {
    return NextResponse.json({ error: "This model is not available." }, { status: 404 });
  }

  let estimate;
  try {
    estimate = estimatePrintPrice({
      volumeCm3: Number(product.volumeCm3),
      material: input.material,
      quantity: input.quantity,
      scalePercent: input.scalePercent,
      serviceFeeKobo: product.serviceFeeKobo,
    });
  } catch {
    return NextResponse.json({ error: "Unable to estimate this print." }, { status: 400 });
  }

  const reference = `AXN-${nanoid(18)}`;
  const [order] = await db
    .insert(ordersTable)
    .values({
      userId,
      productId: product.id,
      quantity: input.quantity,
      material: input.material,
      color: input.color,
      scalePercent: input.scalePercent,
      estimatedWeightGrams: String(estimate.estimatedWeightGrams),
      unitPriceKobo: estimate.unitPriceKobo,
      totalKobo: estimate.totalKobo,
      modificationNotes: input.modificationNotes || null,
      status: "awaiting_payment",
      paystackReference: reference,
    })
    .returning({ id: ordersTable.id });

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    await db
      .update(ordersTable)
      .set({ status: "payment_initialization_failed", updatedAt: new Date() })
      .where(eq(ordersTable.id, order.id));
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const paystackResponse = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      amount: estimate.totalKobo,
      currency: "NGN",
      reference,
      callback_url: `${origin}/store/checkout/return`,
      metadata: {
        orderId: order.id,
        productId: product.id,
        productTitle: product.title,
        quantity: input.quantity,
      },
    }),
    cache: "no-store",
  });

  const payment = (await paystackResponse.json().catch(() => null)) as
    | { status?: boolean; message?: string; data?: { access_code?: string } }
    | null;

  if (!paystackResponse.ok || !payment?.status || !payment.data?.access_code) {
    await db
      .update(ordersTable)
      .set({ status: "payment_initialization_failed", updatedAt: new Date() })
      .where(eq(ordersTable.id, order.id));
    return NextResponse.json(
      { error: payment?.message || "Could not initialize payment." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    accessCode: payment.data.access_code,
    reference,
    amountKobo: estimate.totalKobo,
  });
}
