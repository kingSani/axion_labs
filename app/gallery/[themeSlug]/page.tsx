import { Heart } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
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
  const totalLikes = submissions.reduce((sum, s) => sum + s.likeCount, 0);

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/gallery"
        className="text-sm font-semibold text-slate-500 hover:text-orange-500 dark:text-slate-400"
      >
        ← All themes
      </Link>
      <p className="mt-4 text-xs font-bold uppercase tracking-wide text-orange-500">
        {monthLabel(theme.monthKey)}
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
        {theme.title}
      </h1>
      <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
        {theme.description}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
          {submissions.length} {submissions.length === 1 ? "design" : "designs"}
        </span>
        {/* <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
          <Heart
            size={13}
            aria-hidden="true"
            className={totalLikes > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
          />
          <span className="tabular-nums">{totalLikes}</span>{" "}
          {totalLikes === 1 ? "like" : "likes"}
        </span> */}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {theme.submissionsOpen && (
          <Link
            href="/gallery/submit"
            className="inline-flex rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Submit to this theme
          </Link>
        )}
        <ShareButton
          title={`${monthLabel(theme.monthKey)}: ${theme.title} — Axion Labs`}
          text={theme.description}
          path={`/gallery/${theme.slug}`}
          label="Share theme"
        />
      </div>

      {submissions.length === 0 ? (
        <p className="mt-12 text-sm text-slate-500 dark:text-slate-400">
          No designs have been published for this theme yet.
        </p>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {submissions.map((s) => (
            <SubmissionCard key={s.id} themeSlug={theme.slug} {...s} />
          ))}
        </div>
      )}

      <nav className="mt-14 flex justify-between text-sm font-semibold">
        {older ? (
          <Link
            href={`/gallery/${older.slug}`}
            className="hover:text-orange-500"
          >
            ← {monthLabel(older.monthKey)}
          </Link>
        ) : (
          <span />
        )}
        {newer ? (
          <Link
            href={`/gallery/${newer.slug}`}
            className="hover:text-orange-500"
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
