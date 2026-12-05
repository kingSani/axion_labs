import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth/server";
import { db } from "@/db";
import { productsTable, quoteRequestsTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { quoteSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const { data } = await getAuth().getSession();
  const userId = data?.session?.userId;

  if (!userId) {
    return NextResponse.json({ error: "Sign in to request a custom quote." }, { status: 401 });
  }

  const parsed = quoteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please provide a little more detail about the changes." }, { status: 400 });
  }

  const input = parsed.data;
  const [product] = await db
    .select({ id: productsTable.id })
    .from(productsTable)
    .where(eq(productsTable.id, input.productId))
    .limit(1);

  if (!product) {
    return NextResponse.json({ error: "Model not found." }, { status: 404 });
  }

  await db.insert(quoteRequestsTable).values({
    userId,
    productId: product.id,
    quantity: input.quantity,
    material: input.material,
    color: input.color,
    scalePercent: input.scalePercent,
    request: input.request,
  });

  return NextResponse.json({ success: true });
}
