import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Flame, Sparkles } from "lucide-react";
import Headers from "@/app/components/Headers";
import ShareButton from "@/app/components/ShareButton";
import SubmissionCard from "@/app/components/gallery/SubmissionCard";
import { monthLabel } from "@/lib/gallery/keys";
import {
  getAdjacentThemes,
  getThemeBySlug,
  listThemeSubmissions,
} from "@/lib/gallery/queries";

async function ThemeContent({
  params,
}: {
  params: Promise<{ themeSlug: string }>;
}) {
  const { themeSlug } = await params;
  const theme = await getThemeBySlug(themeSlug);
  if (!theme) notFound();
  const [submissions, { older, newer }] = await Promise.all([
    listThemeSubmissions(theme.id),
    getAdjacentThemes(theme.monthKey),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/gallery"
        className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-slate-600 shadow-sm transition hover:text-orange-500 dark:bg-slate-900 dark:text-slate-300"
      >
        ← All themes
      </Link>

      <div className="mt-5 rounded-[2rem] border-2 border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full bg-orange-500/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
            {monthLabel(theme.monthKey)}
          </span>
          {theme.submissionsOpen && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <Flame size={12} className="fill-orange-500 text-orange-500" />
              Submissions open!
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Sparkles size={12} /> {submissions.length}{" "}
            {submissions.length === 1 ? "build" : "builds"}
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {theme.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
          {theme.description}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {theme.submissionsOpen && (
            <Link
              href="/gallery/submit"
              className="inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
            >
              Drop your build →
            </Link>
          )}
          <ShareButton
            title={`${monthLabel(theme.monthKey)}: ${theme.title} — Axion Labs`}
            text={theme.description}
            path={`/gallery/${theme.slug}`}
            label="Share theme"
          />
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="mt-10 rounded-[2rem] border-2 border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-lg font-extrabold">First spot is wide open! 🚀</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Nobody&apos;s posted for this theme yet — drop your render or 3D model and kick it off!
          </p>
          {theme.submissionsOpen && (
            <Link
              href="/gallery/submit"
              className="mt-5 inline-flex rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400"
            >
              Be the first to submit →
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {submissions.map((s) => (
            <SubmissionCard key={s.id} themeSlug={theme.slug} {...s} />
          ))}
        </div>
      )}

      <nav className="mt-14 flex justify-between gap-4 text-xs font-extrabold uppercase tracking-wide">
        {older ? (
          <Link
            href={`/gallery/${older.slug}`}
            className="rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-800 dark:bg-slate-900"
          >
            ← {monthLabel(older.monthKey)}
          </Link>
        ) : (
          <span />
        )}
        {newer ? (
          <Link
            href={`/gallery/${newer.slug}`}
            className="rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-800 dark:bg-slate-900"
          >
            {monthLabel(newer.monthKey)} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

export default function ThemePage({
  params,
}: {
  params: Promise<{ themeSlug: string }>;
}) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-7xl animate-pulse px-6 pt-12">
            <div className="h-full rounded-3xl bg-white dark:bg-slate-900" />
          </div>
        }
      >
        <ThemeContent params={params} />
      </Suspense>
    </main>
  );
}
