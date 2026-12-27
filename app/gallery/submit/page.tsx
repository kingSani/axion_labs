import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import Headers from "@/app/components/Headers";
import SubmitForm from "@/app/components/gallery/SubmitForm";
import { getAuth } from "@/lib/auth/server";
import { monthLabel } from "@/lib/gallery/keys";
import { listOpenThemes } from "@/lib/gallery/queries";

export const metadata = {
  title: "Submit a design | Axion Labs",
  robots: { index: false, follow: false },
};

async function SubmitContent() {
  await connection();
  const { data } = await getAuth().getSession();

  if (!data?.session?.userId) {
    return (
      <div className="mt-8 rounded-[2rem] border-2 border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xl font-extrabold">Sign in to submit your design</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Sign in so your images and 3D models show up under your profile.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/auth/signin?next=/gallery/submit"
            className="rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
          >
            Sign in →
          </Link>
          <Link
            href="/auth/signup?next=/gallery/submit"
            className="rounded-2xl border-2 border-slate-200 px-6 py-3 text-xs font-extrabold uppercase tracking-wide transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  const themes = await listOpenThemes();
  if (themes.length === 0) {
    return (
      <div className="mt-8 rounded-[2rem] border-2 border-slate-200 bg-white p-7 text-sm text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No theme is accepting submissions right now —{" "}
        <Link href="/gallery" className="font-extrabold text-orange-500 hover:underline">
          browse the gallery
        </Link>{" "}
        while you wait for the next theme.
      </div>
    );
  }

  return (
    <div className="mt-8">
      <SubmitForm
        themes={themes.map((t) => ({
          id: t.id,
          slug: t.slug,
          title: t.title,
          label: monthLabel(t.monthKey),
        }))}
      />
    </div>
  );
}

export default function SubmitPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-8">
        <Link
          href="/gallery"
          className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-slate-600 shadow-sm transition hover:text-orange-500 dark:bg-slate-900 dark:text-slate-300"
        >
          ← Back to Gallery
        </Link>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Submit your design
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Share your renders and optional 3D model for this month&apos;s theme.
          A moderator reviews every entry before it goes live.
        </p>
        <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />}>
          <SubmitContent />
        </Suspense>
      </div>
    </main>
  );
}
