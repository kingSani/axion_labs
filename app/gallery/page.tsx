import { Flame, Sparkles } from "lucide-react";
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
    "Check out what the Axion Labs crew builds every month — spin the 3D models, drop your renders, and get inspired!",
};

async function ThemeGrid() {
  await connection();
  const themes = await listThemesWithPreview();
  if (themes.length === 0) {
    return (
      <div className="mt-10 rounded-[2rem] border-2 border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-lg font-extrabold">First theme dropping soon! 👀</p>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Hang tight — fresh monthly build prompts are right around the corner.
        </p>
      </div>
    );
  }
  const totalDesigns = themes.reduce((sum, t) => sum + t.count, 0);
  const openCount = themes.filter((t) => t.submissionsOpen).length;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <Sparkles size={14} className="text-orange-500" />
          {totalDesigns} published {totalDesigns === 1 ? "build" : "builds"}
        </span>
        {openCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500/15 px-4 py-2 text-emerald-700 dark:text-emerald-300">
            <Flame size={14} className="fill-orange-500 text-orange-500" />
            {openCount} {openCount === 1 ? "theme" : "themes"} open right now!
          </span>
        )}
      </div>

      <div
        id="themes"
        className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {themes.map((t) => (
          <Link
            key={t.id}
            href={`/gallery/${t.slug}`}
            className={`group flex flex-col overflow-hidden rounded-[2rem] border-2 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:bg-slate-900 ${
              t.submissionsOpen
                ? "border-orange-300/80 hover:border-orange-500 dark:border-orange-700/60"
                : "border-slate-200/80 hover:border-orange-400 dark:border-slate-800"
            }`}
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-800">
              {t.thumbnailUrl ? (
                <Image
                  src={t.thumbnailUrl}
                  alt={`${t.title} theme thumbnail`}
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
              ) : t.covers.length === 0 ? (
                <div className="grid h-full w-full place-items-center text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Be the first to drop a build!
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

              <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                  {monthLabel(t.monthKey)}
                </span>
                {t.submissionsOpen && (
                  <span className="rounded-full bg-emerald-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                    🔥 Open
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-1 flex-col p-5">
              <h2 className="text-xl font-extrabold tracking-tight group-hover:text-orange-500">
                {t.title}
              </h2>
              <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {t.description}
              </p>
              <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                <span>
                  {t.count} {t.count === 1 ? "build" : "builds"}
                </span>
                <span className="rounded-xl bg-slate-100 px-3 py-1 text-orange-600 transition group-hover:bg-orange-500 group-hover:text-white dark:bg-slate-800 dark:text-orange-400">
                  Explore →
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

export default function GalleryPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        {/* Vibrant Duolingo-style Gallery Hero */}
        <div className="flex flex-col justify-between gap-6 rounded-[2rem] bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 p-7 text-white shadow-lg sm:flex-row sm:items-end sm:p-9">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.18em] backdrop-blur">
              🎨 Community Showcase
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Community gallery
            </h1>
            <p className="mt-2 max-w-2xl text-sm font-medium text-white/90 sm:text-base">
              New build prompt every month! Spin the 3D models, check out wild
              renders, and flex what you&apos;ve been cooking up.
            </p>
          </div>
          <Link
            href="/gallery/submit"
            className="inline-flex w-fit shrink-0 items-center rounded-2xl border-b-4 border-lime-700 bg-lime-400 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-slate-950 transition hover:bg-lime-300 active:translate-y-0.5 active:border-b-0"
          >
            Drop your build →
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
