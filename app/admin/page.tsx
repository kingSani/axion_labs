import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import AdminDashboard from "./AdminDashboard";
import { getAdminActor } from "@/lib/admin/access";

export const metadata = { title: "Admin | Axion Labs", robots: { index: false, follow: false } };

async function AdminContent() {
  await connection();
  const actor = await getAdminActor();
  if (!actor) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-100 px-6 text-slate-900 dark:bg-slate-950 dark:text-white">
        <section className="max-w-md rounded-3xl bg-white p-8 text-center shadow-sm dark:bg-slate-900">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-500">Axion Labs</p>
          <h1 className="mt-3 text-2xl font-semibold">Admin access required</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Sign in with an approved admin or sub-admin account to manage the site.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/auth/signin?next=/admin" className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white dark:bg-orange-500">Sign in</Link>
            <Link href="/" className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold dark:border-slate-700">Back to site</Link>
          </div>
        </section>
      </main>
    );
  }

  return <AdminDashboard actor={actor} />;
}

function AdminLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-6 text-slate-900 dark:bg-slate-950 dark:text-white">
      <p className="text-sm text-slate-500 dark:text-slate-400">Loading admin…</p>
    </main>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminContent />
    </Suspense>
  );
}
