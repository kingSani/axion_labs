import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getLandingCommunityData } from "@/lib/community/queries";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";

export default async function CommunitySection() {
  await connection();
  const { leaders, challenges, themes, events } =
    await getLandingCommunityData();

  return (
    <>
      {/* 1. LIVE LEADERBOARD & EVENT BOARD */}
      <section id="live" className="bg-white px-6 py-24 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
            Happening now
          </p>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Live community pulse
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Real-time CAD challenge standings, open design prompts, and
                verified builds from engineers across Axion Labs.
              </p>
            </div>
            <Link
              href="/challenges"
              className="text-sm font-semibold text-orange-500 hover:text-orange-600"
            >
              Full standings ↗
            </Link>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Live Leaderboard */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                  <h3 className="text-lg font-semibold tracking-tight">
                    Global Leaderboard
                  </h3>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  Challenges + Gallery points
                </span>
              </div>

              {leaders.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  No verified runs or published designs yet. Join a challenge or
                  submit to the gallery to claim #1.
                </p>
              ) : (
                <ol className="mt-5 divide-y divide-slate-200/70 dark:divide-slate-800">
                  {leaders.map((leader) => {
                    const details: string[] = [];
                    if (leader.challengesCompleted > 0) {
                      details.push(
                        `${leader.challengesCompleted} challenge${leader.challengesCompleted === 1 ? "" : "s"} verified`,
                      );
                    }
                    if (leader.gallerySubmissions > 0) {
                      details.push(
                        `${leader.gallerySubmissions} gallery ${leader.gallerySubmissions === 1 ? "design" : "designs"}`,
                      );
                    }
                    return (
                      <li
                        key={`${leader.rank}-${leader.displayName}`}
                        className="flex items-center justify-between gap-4 py-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="w-7 font-mono text-sm font-bold text-orange-500">
                            #{leader.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                            {leader.userId ? (
                              <Link
                                href={`/creators/${leader.userId}`}
                                className="block truncate text-sm font-semibold hover:text-orange-500"
                              >
                                {leader.displayName}
                              </Link>
                            ) : (
                              <span className="block truncate text-sm font-semibold">
                                {leader.displayName}
                              </span>
                            )}
                            {leader.level && <LevelPill level={leader.level} compact />}
                            </div>
                            <p className="text-xs text-slate-500">
                              {details.join(" · ") || "Community builder"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
                          {leader.points} pts
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {/* Event Board */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold tracking-tight">
                  Event &amp; Activity Board
                </h3>
                <span className="rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-bold text-orange-500">
                  Live
                </span>
              </div>

              {events.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  New community events and themes are coming soon.
                </p>
              ) : (
                <ul className="mt-5 space-y-3">
                  {events.map((event) => (
                    <li key={event.id}>
                      <Link
                        href={event.href}
                        className="block rounded-2xl bg-white p-4 transition hover:ring-1 hover:ring-orange-500/50 dark:bg-slate-900"
                      >
                        <span className="inline-block rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-500">
                          {event.badge}
                        </span>
                        <p className="mt-2 text-sm font-semibold">
                          {event.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {event.subtitle}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. FULL-SECTION MODELLING CHALLENGES */}
      <section id="challenges" className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
              Timed CAD sprints
            </p>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Modelling challenges
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
              Read the orthographic drawing, model the part to target mass, and
              submit your STL to climb the global standings.
            </p>
          </div>
          <Link
            href="/challenges"
            className="inline-flex w-fit rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            All challenges ↗
          </Link>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {challenges.map((challenge) => (
            <Link
              key={challenge.id}
              href={`/challenges/${challenge.slug}`}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                {challenge.drawingUrl ? (
                  <Image
                    src={challenge.drawingUrl}
                    alt={`${challenge.title} orthographic drawing`}
                    fill
                    unoptimized
                    sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    className="object-contain p-3 transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="grid h-full place-items-center text-xs font-mono uppercase tracking-widest text-slate-400">
                    CAD Drawing · {challenge.material}
                  </div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-slate-900/80 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
                  {challenge.difficulty}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-6">
                <h3 className="text-lg font-semibold tracking-tight group-hover:text-orange-500">
                  {challenge.title}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {challenge.description}
                </p>
                <div className="mt-auto flex items-center justify-between pt-5 text-xs font-semibold text-slate-500">
                  <span>{challenge.material}</span>
                  <span className="font-mono text-orange-500">
                    Target {Number(challenge.targetMassG).toFixed(0)} g
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. FULL-SECTION MONTHLY GALLERY THEMES */}
      <section
        id="themes"
        className="bg-white px-6 py-24 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
                Community gallery
              </p>
              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Monthly design themes
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Explore renders and interactive 3D models built around each
                month&apos;s prompt. Like, comment, and follow creators.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/gallery/submit"
                className="inline-flex rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Submit your design
              </Link>
              <Link
                href="/gallery"
                className="inline-flex rounded-full border border-slate-200 px-6 py-3 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
              >
                Explore gallery ↗
              </Link>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {themes.map((theme) => (
              <Link
                key={theme.id}
                href={`/gallery/${theme.slug}`}
                className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                  {theme.thumbnailUrl ? (
                    <Image
                      src={theme.thumbnailUrl}
                      alt={theme.title}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-xs font-semibold uppercase tracking-widest text-slate-400">
                      {theme.monthLabel}
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex gap-2">
                    <span className="rounded-full bg-slate-900/80 px-3 py-1 text-[10px] font-bold text-white backdrop-blur">
                      {theme.monthLabel}
                    </span>
                    {theme.submissionsOpen && (
                      <span className="rounded-full bg-orange-500 px-3 py-1 text-[10px] font-bold text-white">
                        Open
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-semibold tracking-tight group-hover:text-orange-500">
                    {theme.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {theme.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-5 text-xs font-semibold text-slate-500">
                    <span>
                      {theme.count} published{" "}
                      {theme.count === 1 ? "entry" : "entries"} →
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-slate-600 dark:text-slate-300">
                      <Heart
                        size={13}
                        aria-hidden="true"
                        className={theme.likeCount > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
                      />
                      {theme.likeCount}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
