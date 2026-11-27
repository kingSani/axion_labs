import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { productsTable } from "@/db/schema";
import { estimatePrintPrice } from "@/lib/pricing";
import { materialSchema } from "@/lib/validation";
import { z } from "zod";

const schema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(50),
  material: materialSchema,
  scalePercent: z.number().int().min(50).max(150),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid estimate request." }, { status: 400 });
  }

  const [product] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, parsed.data.productId))
    .limit(1);

  if (!product || !product.published) {
    return NextResponse.json({ error: "Model not found." }, { status: 404 });
  }

  try {
    const estimate = estimatePrintPrice({
      volumeCm3: Number(product.volumeCm3),
      material: parsed.data.material,
      quantity: parsed.data.quantity,
      scalePercent: parsed.data.scalePercent,
      serviceFeeKobo: product.serviceFeeKobo,
    });
    return NextResponse.json(estimate);
  } catch {
    return NextResponse.json({ error: "Unable to calculate estimate." }, { status: 400 });
  }
}
