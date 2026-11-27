import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { productsTable } from "@/db/schema";
import StorePage from "@/app/components/store/StorePage";

export const metadata = {
  title: "3D Print Store | Axion Labs",
  description: "Explore interactive 3D models and order physical 3D prints from Axion Labs.",
};

async function StoreCatalog() {
  const rows = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.published, true))
    .orderBy(asc(productsTable.title));

  const products = rows.map((product) => ({
    id: product.id,
    slug: product.slug,
    title: product.title,
    description: product.description,
    category: product.category,
    modelUrl: product.modelUrl,
    volumeCm3: Number(product.volumeCm3),
    serviceFeeKobo: product.serviceFeeKobo,
  }));

  return <StorePage products={products} />;
}

function StoreLoading() {
  return (
    <main className="min-h-screen bg-slate-100 px-6 py-20 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="h-10 w-64 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="mt-5 h-5 w-96 max-w-full rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-80 rounded-3xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      </div>
    </main>
  );
}

export default function StoreRoute() {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <StoreLoadingBoundary />
    </div>
  );
}

function StoreLoadingBoundary() {
  return (
    <Suspense fallback={<StoreLoading />}>
      <StoreCatalog />
    </Suspense>
  );
}
