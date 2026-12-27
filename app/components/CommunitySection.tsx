import { Flame, Heart, LockOpen, Trophy, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getLandingCommunityData } from "@/lib/community/queries";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";

function medal(rank: number) {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `#${rank}`;
}

export default async function CommunitySection() {
  await connection();
  const { leaders, challenges, themes, events } =
    await getLandingCommunityData();

  const openLeaderSpots = Math.max(0, 5 - leaders.length);

  return (
    <>
      {/* 1. LIVE LEADERBOARD & EVENT BOARD */}
      <section id="live" className="bg-white px-6 py-24 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.2em] text-orange-500">
            Happening now
          </p>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                Live community pulse
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Live CAD challenge standings, open monthly themes, and recent
                verified runs from engineers across Axion Labs.
              </p>
            </div>
            <Link
              href="/challenges"
              className="text-sm font-extrabold text-orange-500 hover:text-orange-600"
            >
              Full standings ↗
            </Link>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Live Leaderboard — balanced height even with few entries */}
            <div className="flex flex-col justify-between rounded-[2rem] border-2 border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                    <h3 className="text-lg font-extrabold tracking-tight">
                      Global Leaderboard
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Challenges + Gallery points
                  </span>
                </div>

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
                          <span className="w-7 text-center font-mono text-sm font-extrabold text-orange-500">
                            {medal(leader.rank)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {leader.userId ? (
                                <Link
                                  href={`/creators/${leader.userId}`}
                                  className="block truncate text-sm font-bold hover:text-orange-500"
                                >
                                  {leader.displayName}
                                </Link>
                              ) : (
                                <span className="block truncate text-sm font-bold">
                                  {leader.displayName}
                                </span>
                              )}
                              {leader.level && <LevelPill level={leader.level} compact />}
                            </div>
                            <p className="text-xs text-slate-500">
                              {details.join(" · ") || "Community member"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-extrabold tabular-nums">
                          {leader.points} pts
                        </span>
                      </li>
                    );
                  })}

                  {Array.from({ length: openLeaderSpots }).map((_, idx) => {
                    const rank = leaders.length + idx + 1;
                    return (
                      <li
                        key={`open-spot-${rank}`}
                        className="flex items-center justify-between gap-4 py-3.5 text-slate-400 dark:text-slate-500"
                      >
                        <div className="flex items-center gap-3.5">
                          <span className="w-7 text-center font-mono text-sm font-bold opacity-60">
                            #{rank}
                          </span>
                          <span className="text-xs italic">
                            {rank === 1
                              ? "Top spot is open — complete a challenge or submit a design"
                              : `Open Top-5 spot — claim #${rank}`}
                          </span>
                        </div>
                        <span className="rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-[10px] font-semibold dark:border-slate-700">
                          Open
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <b className="text-slate-900 dark:text-slate-100">Want your name up here?</b>{" "}
                  Submit a gallery design or join a weekly challenge.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/gallery/submit"
                    className="rounded-xl border-b-2 border-orange-700 bg-orange-500 px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-orange-400"
                  >
                    Submit design
                  </Link>
                  <Link
                    href="/challenges"
                    className="rounded-xl border-2 border-slate-200 px-3.5 py-1.5 text-xs font-bold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
                  >
                    Challenges
                  </Link>
                </div>
              </div>
            </div>

            {/* Event Board */}
            <div className="rounded-[2rem] border-2 border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-extrabold tracking-tight">
                  Event &amp; Activity Board
                </h3>
                <span className="rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-600 dark:text-orange-400">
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
                        className="block rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:-translate-y-0.5 hover:border-orange-400 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <span className="inline-block rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                          {event.badge}
                        </span>
                        <p className="mt-2 text-sm font-bold">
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

      {/* 2. ZERO TO HERO JOURNEY — LANDING SPOTLIGHT */}
      <section id="journey" className="mx-auto max-w-7xl px-6 py-20">
        <div className="relative overflow-hidden rounded-[2rem] border-2 border-emerald-400/50 bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 p-8 text-white shadow-xl sm:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-lime-200 backdrop-blur">
                <Flame size={14} className="fill-orange-400 text-orange-300" />
                Zero to Hero · 17 Levels
              </span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                Go from basic brackets to an Engine Piston.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-emerald-50/90 sm:text-base">
                Start at Level 1, model the drawing in your CAD app, upload your
                STL, and unlock the next level. Keep your daily streak going and
                watch your skills grow one part at a time.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href="/journey"
                  className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-lime-700 bg-lime-400 px-7 py-3.5 text-sm font-extrabold uppercase tracking-wide text-slate-950 transition hover:bg-lime-300 active:translate-y-0.5 active:border-b-0"
                >
                  Start Level 1 Free →
                </Link>
                <span className="text-xs font-semibold text-emerald-100/90">
                  5 Beginner · 8 Mid · 4 Difficult
                </span>
              </div>
            </div>

            <div className="grid gap-3 lg:col-span-5">
              <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-lime-400 font-mono text-base font-black text-slate-950 shadow">
                  01
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-lime-200">
                    Foundations · Lv 1–5
                  </p>
                  <p className="truncate text-sm font-bold">
                    Stepped L-Bracket → Split Shaft Clamp
                  </p>
                </div>
                <LockOpen size={18} className="shrink-0 text-lime-300" />
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400 font-mono text-base font-black text-slate-950 shadow">
                  06
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
                    Core Mechanical · Lv 6–13
                  </p>
                  <p className="truncate text-sm font-bold">
                    18-Tooth Spur Gear, Pipe Elbow &amp; Lofts
                  </p>
                </div>
                <Flame size={18} className="shrink-0 text-amber-300" />
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-400 font-mono text-base font-black text-slate-950 shadow">
                  17
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-200">
                    Mastery · Lv 14–17
                  </p>
                  <p className="truncate text-sm font-bold">
                    U-Manifold &amp; Full Engine Piston
                  </p>
                </div>
                <Trophy size={18} className="shrink-0 text-rose-200" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FULL-SECTION MODELLING CHALLENGES (Duolingo-tactile cards, calm dark accent) */}
      {challenges.length > 0 && (
        <section id="challenges" className="mx-auto max-w-7xl px-6 pb-24 pt-4">
          <div className="flex flex-col justify-between gap-6 rounded-[2rem] border-2 border-slate-800 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-7 text-white shadow-lg md:flex-row md:items-end sm:p-9">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-orange-300">
                <Zap size={13} /> Timed CAD Challenges
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Modelling challenges
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                Read the orthographic drawing, model the part to target mass, and
                submit your STL to climb the leaderboard.
              </p>
            </div>
            <Link
              href="/challenges"
              className="inline-flex w-fit shrink-0 rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
            >
              All challenges →
            </Link>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {challenges.map((challenge) => (
              <Link
                key={challenge.id}
                href={`/challenges/${challenge.slug}`}
                className="group flex flex-col overflow-hidden rounded-[2rem] border-2 border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-1 hover:border-orange-400 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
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
                  <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                    {challenge.difficulty}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-extrabold tracking-tight group-hover:text-orange-500">
                    {challenge.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {challenge.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-5 text-xs font-bold text-slate-500">
                    <span>{challenge.material}</span>
                    <span className="rounded-xl bg-orange-500/10 px-2.5 py-1 font-mono text-orange-600 dark:text-orange-400">
                      Target {Number(challenge.targetMassG).toFixed(0)} g
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. SINGULAR MONTHLY DESIGN THEME SHOWCASE (ambient thumbnail-matched backdrop) */}
      {(() => {
        const featuredTheme =
          themes.find((t) => t.submissionsOpen) ?? themes[0] ?? null;
        if (!featuredTheme) return null;
        const pastThemes = themes
          .filter((t) => t.id !== featuredTheme.id)
          .slice(0, 3);

        return (
          <section
            id="themes"
            className="bg-white px-6 py-24 dark:bg-slate-900/40"
          >
            <div className="mx-auto max-w-7xl">
              <div className="relative overflow-hidden rounded-[2rem] border-2 border-slate-900/15 bg-slate-950 p-7 text-white shadow-2xl sm:p-10 lg:p-12 dark:border-white/10">
                {/* Ambient background color wash derived from the theme thumbnail */}
                {featuredTheme.thumbnailUrl ? (
                  <>
                    <Image
                      src={featuredTheme.thumbnailUrl}
                      alt=""
                      aria-hidden="true"
                      fill
                      unoptimized
                      sizes="100vw"
                      className="pointer-events-none scale-125 object-cover opacity-85 blur-3xl saturate-150"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950/80 via-slate-950/60 to-slate-950/85"
                    />
                  </>
                ) : (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500"
                  />
                )}

                <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
                  {/* Left: Unified Header + Active Theme Details */}
                  <div className="lg:col-span-7">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-white backdrop-blur">
                        Monthly design theme
                      </span>
                      <span className="rounded-full bg-slate-950/60 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white/90 backdrop-blur">
                        {featuredTheme.monthLabel}
                      </span>
                      {featuredTheme.submissionsOpen && (
                        <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white shadow">
                          Open
                        </span>
                      )}
                    </div>

                    <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                      {featuredTheme.title}
                    </h2>
                    <p className="mt-3 max-w-xl text-sm leading-7 text-white/85 sm:text-base">
                      {featuredTheme.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-bold text-white/80">
                      <span>
                        {featuredTheme.count} published{" "}
                        {featuredTheme.count === 1 ? "design" : "designs"}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Heart
                          size={13}
                          aria-hidden="true"
                          className={
                            featuredTheme.likeCount > 0
                              ? "fill-orange-400 text-orange-400"
                              : "text-white/60"
                          }
                        />
                        {featuredTheme.likeCount}
                      </span>
                    </div>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      {featuredTheme.submissionsOpen && (
                        <Link
                          href="/gallery/submit"
                          className="inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
                        >
                          Submit your design →
                        </Link>
                      )}
                      <Link
                        href={`/gallery/${featuredTheme.slug}`}
                        className="inline-flex rounded-2xl border-2 border-white/30 bg-white/10 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white backdrop-blur transition hover:bg-white/20"
                      >
                        View theme
                      </Link>
                      <Link
                        href="/gallery"
                        className="inline-flex rounded-2xl px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white/85 transition hover:text-white"
                      >
                        All themes ↗
                      </Link>
                    </div>
                  </div>

                  {/* Right: Framed Thumbnail Preview */}
                  <div className="lg:col-span-5">
                    <Link
                      href={`/gallery/${featuredTheme.slug}`}
                      className="group relative block aspect-[16/10] w-full overflow-hidden rounded-3xl border-2 border-white/25 bg-slate-900/60 shadow-2xl transition hover:-translate-y-1 hover:border-white/50"
                    >
                      {featuredTheme.thumbnailUrl ? (
                        <Image
                          src={featuredTheme.thumbnailUrl}
                          alt={featuredTheme.title}
                          fill
                          unoptimized
                          sizes="(min-width: 1024px) 40vw, 100vw"
                          className="object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-xs font-extrabold uppercase tracking-widest text-white/70">
                          {featuredTheme.monthLabel}
                        </div>
                      )}
                    </Link>
                  </div>
                </div>

                {/* Compact archive strip for earlier themes */}
                {pastThemes.length > 0 && (
                  <div className="relative z-10 mt-8 flex flex-wrap items-center gap-2 border-t border-white/15 pt-5 text-xs">
                    <span className="font-bold text-white/70">Past themes:</span>
                    {pastThemes.map((past) => (
                      <Link
                        key={past.id}
                        href={`/gallery/${past.slug}`}
                        className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-semibold text-white/90 backdrop-blur transition hover:bg-white/20"
                      >
                        {past.monthLabel}: {past.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}
    </>
  );
}
