"use client";

import { useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { InfoPopover } from "./ChallengeExplainer";
import type { LeaderboardEntry, LeaderboardPeriod } from "@/lib/challenges/leaderboard";
import type { BuilderLevel } from "@/lib/badges";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";

type RankedEntry = LeaderboardEntry & { level: BuilderLevel | null };

function medal(rank: number) {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `#${rank}`;
}

export default function LeaderboardTable({
  slug,
  initialEntries,
}: {
  slug: string;
  initialEntries: RankedEntry[];
}) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("all");
  const [monthEntries, setMonthEntries] = useState<RankedEntry[]>(initialEntries);
  const [loading, setLoading] = useState(false);

  const entries = period === "all" ? initialEntries : monthEntries;
  const openSpots = Math.max(0, 3 - entries.length);

  async function choose(next: LeaderboardPeriod) {
    if (next === period) return;
    setPeriod(next);
    if (next === "all") return;
    setLoading(true);
    try {
      const res = await fetch(`/api/challenges/${slug}/leaderboard?period=${next}`);
      if (res.ok) setMonthEntries((await res.json()).entries);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-[2rem] border-2 border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-orange-500/15 text-orange-500">
            <Trophy size={16} />
          </span>
          <h2 className="font-extrabold tracking-tight">Leaderboard</h2>
          <InfoPopover
            label="Explain challenge leaderboard rules"
            title="How rankings work"
            body="Fastest verified server time wins! Only your personal best counts. Ties break by earliest run, then tightest mass accuracy."
          />
        </div>
        <div className="flex rounded-2xl bg-slate-100 p-1 text-xs font-extrabold dark:bg-slate-800">
          {(["all", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => choose(value)}
              className={`rounded-xl px-3 py-1.5 transition ${
                period === value
                  ? "bg-orange-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-orange-500 dark:text-slate-300"
              }`}
            >
              {value === "all" ? "All time" : "This month"}
            </button>
          ))}
        </div>
      </div>

      <ol className={`divide-y divide-slate-100 dark:divide-slate-800 ${loading ? "opacity-50" : ""}`}>
        {entries.map((entry) => {
          const userId = entry.participantKey.startsWith("u:")
            ? entry.participantKey.slice(2)
            : null;
          return (
            <li key={entry.attemptId} className="flex items-center gap-3.5 py-3">
              <span className="w-8 text-center font-mono text-sm font-extrabold text-orange-500">
                {medal(entry.rank)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                  {userId ? (
                    <Link href={`/creators/${userId}`} className="hover:text-orange-500">
                      {entry.displayName}
                    </Link>
                  ) : (
                    entry.displayName
                  )}
                  {entry.level && <LevelPill level={entry.level} compact />}
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{entry.massErrorPct.toFixed(2)}% off target</span>
                  {entry.isGuest && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                      Guest
                    </span>
                  )}
                  {entry.reviewed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                      Verified
                      <InfoPopover
                        label="Explain Verified badge"
                        title="Moderator checked"
                        body="An Axion Labs moderator reviewed this screen recording and stamped it legit."
                        align="right"
                      />
                    </span>
                  )}
                </p>
              </div>
              <span className="font-mono text-sm font-extrabold tabular-nums">
                {entry.formattedTime}
              </span>
            </li>
          );
        })}

        {Array.from({ length: openSpots }).map((_, idx) => {
          const rank = entries.length + idx + 1;
          return (
            <li
              key={`podium-open-${rank}`}
              className="flex items-center justify-between gap-3 py-3 text-xs text-slate-400 dark:text-slate-500"
            >
              <div className="flex items-center gap-3.5">
                <span className="w-8 text-center font-mono text-sm font-bold opacity-65">
                  {medal(rank)}
                </span>
                <span className="italic">
                  {rank === 1
                    ? "No runs yet — claim the #1 time!"
                    : `Open podium spot #${rank}`}
                </span>
              </div>
              <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-semibold dark:border-slate-700">
                Open
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
