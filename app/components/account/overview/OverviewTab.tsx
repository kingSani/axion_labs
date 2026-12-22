import Link from "next/link";
import { ArrowRight, Images, Trophy } from "lucide-react";
import { formatElapsed } from "@/lib/challenges/leaderboard";
import type {
  AccountAttempt,
  AccountCommunityStats,
  AccountSubmission,
  AccountTab,
  AccountUser,
} from "../types";
import { formatDate } from "../utilities";
import Panel from "../shared/Panel";
import StatCard from "../shared/StatCard";
import StatusBadge from "../shared/StatusBadge";
import EmptyState from "../shared/EmptyState";
import { BadgeGrid } from "@/app/components/badges/BadgeShowcase";

export default function OverviewTab({
  user,
  attempts,
  submissions,
  communityStats,
  onNavigate,
}: {
  user: AccountUser;
  attempts: AccountAttempt[];
  submissions: AccountSubmission[];
  communityStats: AccountCommunityStats;
  onNavigate: (tab: AccountTab) => void;
}) {
  const latestAttempts = attempts.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Global standing"
          value={
            communityStats.globalRank
              ? `#${communityStats.globalRank}`
              : "Unranked"
          }
          icon={<Trophy size={19} />}
        />
        <StatCard
          label="Gallery entries"
          value={String(submissions.length)}
          icon={<Images size={19} />}
        />
      </div>

      {communityStats.badgeProfile && (
        <div className="space-y-4">
          <Panel
            title="Badges & achievements"
            description="Earn badges across CAD sprints, monthly gallery themes, and community feedback."
          >
            <BadgeGrid
              unlockedBadges={communityStats.badgeProfile.unlockedBadges}
            />
          </Panel>
        </div>
      )}

      <Panel
        title="Recent challenge runs"
        description={`Your latest timed builds, ${user.name || "there"}.`}
        action={
          <button
            type="button"
            onClick={() => onNavigate("challenges")}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-bold text-orange-500 transition hover:bg-orange-500/10"
          >
            All attempts <ArrowRight size={14} />
          </button>
        }
      >
        {latestAttempts.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {latestAttempts.map((attempt) => (
              <div
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/challenges/${attempt.challengeSlug}`}
                    className="truncate text-sm font-semibold hover:text-orange-500"
                  >
                    {attempt.challengeTitle}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(attempt.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 sm:gap-3">
                  {attempt.elapsedMs !== null && (
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {formatElapsed(attempt.elapsedMs)}
                    </span>
                  )}
                  <StatusBadge status={attempt.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No challenge runs yet"
            description="Start a modelling challenge to record your first verified time."
          />
        )}
      </Panel>

    </div>
  );
}
