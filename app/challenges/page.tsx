import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import Headers from "@/app/components/Headers";
import {
  ChallengesWelcomePopup,
  InfoPopover,
} from "@/app/components/challenges/ChallengeExplainer";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import {
  formatElapsed,
  GALLERY_FEATURED_BONUS_POINTS,
  GALLERY_SUBMISSION_POINTS,
} from "@/lib/challenges/leaderboard";
import { getLevelForPoints } from "@/lib/badges";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";

export const metadata = {
  title: "Modelling Challenges | Axion Labs",
  description:
    "Model a part to a target mass as fast as you can and climb the leaderboard.",
};

const difficultyStyle: Record<string, string> = {
  beginner: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  intermediate: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  advanced: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
};

async function ChallengeList() {
  await connection();

  const [challenges, global] = await Promise.all([
    db
      .select()
      .from(challengesTable)
      .where(eq(challengesTable.isActive, true))
      .orderBy(asc(challengesTable.createdAt)),
    getGlobalLeaderboard("all"),
  ]);

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="grid gap-5 sm:grid-cols-2">
        {challenges.length === 0 && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No challenges are live yet. Check back soon.
          </p>
        )}
        {challenges.map((c) => (
          <Link
            key={c.id}
            href={`/challenges/${c.slug}`}
            className="group rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900"
          >
            <span
              className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold capitalize ${difficultyStyle[c.difficulty] ?? difficultyStyle.beginner}`}
            >
              {c.difficulty}
            </span>
            <h2 className="mt-4 text-lg font-semibold tracking-tight group-hover:text-orange-500">
              {c.title}
            </h2>
            <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
              {c.description}
            </p>
            <p className="mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {c.material} ·{" "}
              {c.randomiseTarget
                ? "random target"
                : `${Number(c.targetMassG)} g`}{" "}
              · ±{Number(c.tolerancePct)}%
            </p>
          </Link>
        ))}
      </div>

      <aside className="h-fit rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold tracking-tight">Overall standings</h2>
          <InfoPopover
            label="Explain overall standings points"
            title="Combined points breakdown"
            body={`Challenge ranks earn 100 pts (1st), 80 (2nd), 65 (3rd), tapering to 5 pts. Every published gallery submission also earns +${GALLERY_SUBMISSION_POINTS} pts (+${GALLERY_FEATURED_BONUS_POINTS} bonus if featured), including past submissions.`}
            align="right"
          />
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Challenges (100 / 80 / 65…) + Gallery (+{GALLERY_SUBMISSION_POINTS} pts
          per published design, +{GALLERY_FEATURED_BONUS_POINTS} featured).
        </p>
        {global.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No results yet.
          </p>
        ) : (
          <ol className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {global.slice(0, 10).map((entry) => {
              const userId = entry.participantKey.startsWith("u:")
                ? entry.participantKey.slice(2)
                : null;
              const breakdownParts: string[] = [];
              if (entry.challengesCompleted > 0) {
                breakdownParts.push(
                  `${formatElapsed(entry.totalElapsedMs)} · ${entry.challengesCompleted} ch`,
                );
              }
              if (entry.gallerySubmissions > 0) {
                breakdownParts.push(
                  `${entry.gallerySubmissions} ${entry.gallerySubmissions === 1 ? "design" : "designs"}`,
                );
              }

              return (
                <li
                  key={entry.participantKey}
                  className="flex items-center gap-3 py-2.5"
                >
                  <span className="w-7 text-center font-mono text-sm font-bold text-orange-500">
                    {entry.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {userId ? (
                      <Link href={`/creators/${userId}`} className="hover:text-orange-500">
                        {entry.displayName}
                      </Link>
                    ) : (
                      entry.displayName
                    )}
                    {entry.isGuest && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                        Guest
                      </span>
                    )}
                    {!entry.isGuest && (
                      <span className="mt-1 block">
                        <LevelPill level={getLevelForPoints(entry.points)} compact />
                      </span>
                    )}
                  </span>
                  <span className="text-right text-sm font-bold tabular-nums">
                    {entry.points} pts
                    {breakdownParts.length > 0 && (
                      <span className="block font-mono text-[10px] font-normal text-slate-500">
                        {breakdownParts.join(" · ")}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </aside>
    </div>
  );
}

function ListLoading() {
  return (
    <div className="mt-10 grid animate-pulse gap-8 lg:grid-cols-[1fr_360px]">
      <div className="grid gap-5 sm:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-44 rounded-3xl bg-white dark:bg-slate-900"
          />
        ))}
      </div>
      <div className="h-80 rounded-3xl bg-white dark:bg-slate-900" />
    </div>
  );
}

export default function ChallengesPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Modelling challenges
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
          Model a part to a target mass as fast as you can. Your screen is
          recorded and timed by our server, and the fastest verified times top
          the leaderboard. Sign in to compete and record your times on the
          leaderboard.
        </p>
        <ChallengesWelcomePopup />
        <Suspense fallback={<ListLoading />}>
          <ChallengeList />
        </Suspense>
      </div>
    </main>
  );
}
