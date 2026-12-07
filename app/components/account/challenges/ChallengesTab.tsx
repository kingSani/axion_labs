import Link from "next/link";
import { Award, CheckCircle2, Trophy } from "lucide-react";
import { formatElapsed } from "@/lib/challenges/leaderboard";
import type { AccountAttempt, AccountCommunityStats } from "../types";
import { formatDate } from "../utilities";
import Panel from "../shared/Panel";
import StatCard from "../shared/StatCard";
import StatusBadge from "../shared/StatusBadge";
import EmptyState from "../shared/EmptyState";

export default function ChallengesTab({
  attempts,
  stats,
}: {
  attempts: AccountAttempt[];
  stats: AccountCommunityStats;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Global rank"
          value={stats.globalRank ? `#${stats.globalRank}` : "Unranked"}
          icon={<Trophy size={19} />}
        />
        <StatCard
          label="Leaderboard points"
          value={`${stats.points} pts`}
          icon={<Award size={19} />}
        />
        <StatCard
          label="Challenges completed"
          value={String(stats.challengesCompleted)}
          icon={<CheckCircle2 size={19} />}
        />
      </div>

      <Panel
        title="Challenge attempts"
        description="Your timed modelling runs, mass checks, and video review statuses."
        action={
          <Link
            href="/challenges"
            className="inline-flex min-h-9 items-center rounded-full bg-orange-500 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-orange-600"
          >
            Browse challenges
          </Link>
        }
      >
        {attempts.length ? (
          <div className="space-y-3">
            {attempts.map((attempt) => (
              <article
                key={attempt.id}
                className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/challenges/${attempt.challengeSlug}`}
                      className="font-semibold hover:text-orange-500"
                    >
                      {attempt.challengeTitle}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(attempt.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={attempt.status} />
                    {attempt.reviewStatus !== "none" && (
                      <StatusBadge status={attempt.reviewStatus} />
                    )}
                  </div>
                </div>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-400">Elapsed time</p>
                    <p className="mt-1 font-mono font-semibold tabular-nums">
                      {attempt.elapsedMs !== null
                        ? formatElapsed(attempt.elapsedMs)
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Model mass</p>
                    <p className="mt-1 tabular-nums">
                      {attempt.submittedMassG
                        ? `${Number(attempt.submittedMassG).toFixed(1)} g / ${Number(attempt.targetMassG).toFixed(1)} g`
                        : `Target ${Number(attempt.targetMassG).toFixed(1)} g`}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Mass error</p>
                    <p className="mt-1 tabular-nums">
                      {attempt.massErrorPct
                        ? `${Number(attempt.massErrorPct).toFixed(2)}%`
                        : "—"}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No challenge attempts yet"
            description="Take on a timed CAD modelling challenge to earn points and climb the leaderboard."
          />
        )}
      </Panel>
    </div>
  );
}
