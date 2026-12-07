import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Headers from "@/app/components/Headers";
import { listThemesWithPreview } from "@/lib/gallery/queries";
import { monthLabel } from "@/lib/gallery/keys";

export const metadata = {
  title: "Community Gallery | Axion Labs",
  description:
    "A public archive of what the Axion Labs community designs every month, grouped by monthly theme.",
};

async function ThemeGrid() {
  // Themes are created in the admin console, so read them at request time
  // instead of baking the gallery into the deployment's static shell.
  await connection();
  const themes = await listThemesWithPreview();
  if (themes.length === 0) {
    return (
      <p className="mt-12 text-sm text-slate-500 dark:text-slate-400">
        No themes yet. Check back soon.
      </p>
    );
  }
  return (
    <div id="themes" className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {themes.map((t) => (
        <Link
          key={t.id}
          href={`/gallery/${t.slug}`}
          className="group overflow-hidden rounded-3xl bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900"
        >
          <div className="relative aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-800">
            {t.thumbnailUrl ? (
              <Image
                src={t.thumbnailUrl}
                alt={`${t.title} theme thumbnail`}
                fill
                unoptimized
                sizes="33vw"
                className="object-cover transition duration-300 group-hover:scale-105"
              />
            ) : t.covers.length === 0 ? (
              <div className="grid h-full w-full place-items-center text-xs font-semibold text-slate-500">
                No entries yet
              </div>
            ) : (
              <div className="grid h-full grid-cols-2 grid-rows-2 gap-0.5">
                {t.covers.map((url, i) => (
                  <div
                    key={url}
                    className={`relative overflow-hidden ${t.covers.length === 1 ? "col-span-2 row-span-2" : t.covers.length === 3 && i === 0 ? "row-span-2" : ""}`}
                  >
                    <Image
                      src={url}
                      alt=""
                      fill
                      unoptimized
                      sizes="33vw"
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-orange-500">
              {monthLabel(t.monthKey)}
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">
              {t.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.count} {t.count === 1 ? "design" : "designs"}
              {t.submissionsOpen && " · open for submissions"}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function GalleryPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Community gallery
            </h1>
            <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
              Every month the community tackles a new theme. Browse the designs,
              spin the 3D models and meet the people behind them.
            </p>
          </div>
          <Link
            href="/gallery/submit"
            className="rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Submit your design
          </Link>
        </div>
        <Suspense
          fallback={
            <div className="mt-12 grid animate-pulse gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 rounded-3xl bg-white dark:bg-slate-900"
                />
              ))}
            </div>
          }
        >
          <ThemeGrid />
        </Suspense>
      </div>
    </main>
  );
}
