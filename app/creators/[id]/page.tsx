import Link from "next/link";
import { and, desc, eq, gt, isNotNull, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@/db";
import {
  attemptsTable,
  challengesTable,
  gallerySubmissionsTable,
  galleryThemesTable,
  userInNeonAuth,
} from "@/db/schema";
import Headers from "@/app/components/Headers";
import SubmissionCard from "@/app/components/gallery/SubmissionCard";
import { INVALIDATING_FLAGS } from "@/lib/challenges/constants";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import { formatElapsed } from "@/lib/challenges/leaderboard";
import { isUuid } from "@/lib/gallery/keys";
import { getLikeCountsBySubmissionIds, toCard } from "@/lib/gallery/queries";
import { getUserBadgeProfile } from "@/lib/badges/queries";
import { BadgeGrid, LevelPill, LevelProgressCard } from "@/app/components/badges/BadgeShowcase";

async function CreatorContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [user] = await db
    .select({ id: userInNeonAuth.id, name: userInNeonAuth.name })
    .from(userInNeonAuth)
    .where(eq(userInNeonAuth.id, id))
    .limit(1);
  if (!user) notFound();

  const [submissions, attemptRows, globalBoard, badgeProfile] = await Promise.all([
    db
      .select({ submission: gallerySubmissionsTable, themeSlug: galleryThemesTable.slug })
      .from(gallerySubmissionsTable)
      .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
      .where(
        and(
          eq(gallerySubmissionsTable.userId, id),
          eq(gallerySubmissionsTable.status, "published"),
        ),
      )
      .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt)),
    db
      .select({
        id: attemptsTable.id,
        elapsedMs: attemptsTable.elapsedMs,
        massErrorPct: attemptsTable.massErrorPct,
        flags: attemptsTable.flags,
        reviewStatus: attemptsTable.reviewStatus,
        challengeTitle: challengesTable.title,
        challengeSlug: challengesTable.slug,
      })
      .from(attemptsTable)
      .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(
        and(
          eq(attemptsTable.userId, id),
          eq(attemptsTable.status, "verified"),
          eq(attemptsTable.massValid, true),
          isNotNull(attemptsTable.elapsedMs),
          gt(attemptsTable.elapsedMs, 0),
          ne(attemptsTable.reviewStatus, "rejected"),
          eq(challengesTable.isActive, true),
        ),
      )
      .orderBy(desc(attemptsTable.submittedAt)),
    getGlobalLeaderboard("all"),
    getUserBadgeProfile(id),
  ]);

  const likesMap = await getLikeCountsBySubmissionIds(
    submissions.map(({ submission }) => submission.id),
  );

  const attempts = attemptRows
    .filter((attempt) =>
      attempt.flags.every(
        (flag) => !INVALIDATING_FLAGS.includes(flag.type) || attempt.reviewStatus === "approved",
      ),
    )
    .slice(0, 20);
  const standing = globalBoard.find((entry) => entry.participantKey === `u:${id}`);
  const name = user.name.trim() || "Community member";

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <div className="rounded-3xl bg-white p-6 shadow-sm sm:p-8 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-5">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-orange-500/10 text-2xl font-bold text-orange-500">
            {name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{name}</h1>
              <LevelPill level={badgeProfile.level} />
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {standing
                ? `Global Rank #${standing.rank} · ${standing.points} pts · ${standing.challengesCompleted} challenge${standing.challengesCompleted === 1 ? "" : "s"}`
                : "Axion Labs Community Member"}
              {" · "}
              {submissions.length} published design{submissions.length === 1 ? "" : "s"}
            </p>
            {badgeProfile.unlockedBadges.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {badgeProfile.unlockedBadges.slice(0, 6).map((badge) => (
                  <span
                    key={badge.id}
                    title={badge.description}
                    className="rounded-full bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-600 dark:text-orange-400"
                  >
                    {badge.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="mt-8 space-y-5">
        <LevelProgressCard profile={badgeProfile} />
        <div className="rounded-3xl bg-white p-5 shadow-sm sm:p-6 dark:bg-slate-900">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Earned badges</h2>
          <BadgeGrid unlockedBadges={badgeProfile.unlockedBadges} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Published designs</h2>
        {submissions.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No published gallery designs yet.</p>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {submissions.map(({ submission, themeSlug }) => (
              <SubmissionCard
                key={submission.id}
                themeSlug={themeSlug}
                {...toCard(submission, likesMap.get(submission.id) ?? 0)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">Verified challenge times</h2>
        {attempts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No verified challenge times yet.</p>
        ) : (
          <div className="mt-5 divide-y divide-slate-100 rounded-3xl bg-white p-5 shadow-sm dark:divide-slate-800 dark:bg-slate-900">
            {attempts.map((attempt) => (
              <div key={attempt.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div>
                  <Link href={`/challenges/${attempt.challengeSlug}`} className="text-sm font-semibold hover:text-orange-500">
                    {attempt.challengeTitle}
                  </Link>
                  {attempt.massErrorPct !== null && (
                    <p className="text-xs text-slate-500">{Number(attempt.massErrorPct).toFixed(2)}% off target</p>
                  )}
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-orange-500">
                  {attempt.elapsedMs !== null ? formatElapsed(attempt.elapsedMs) : "—"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function CreatorPage({ params }: { params: Promise<{ id: string }> }) {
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
        <CreatorContent params={params} />
      </Suspense>
    </main>
  );
}
