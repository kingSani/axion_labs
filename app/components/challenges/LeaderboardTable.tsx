"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry, LeaderboardPeriod } from "@/lib/challenges/leaderboard";

export default function LeaderboardTable({
  slug,
  initialEntries,
}: {
  slug: string;
  initialEntries: LeaderboardEntry[];
}) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("all");
  const [entries, setEntries] = useState(initialEntries);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (period === "all") setEntries(initialEntries);
  }, [initialEntries, period]);

  async function choose(next: LeaderboardPeriod) {
    if (next === period) return;
    setPeriod(next);
    setLoading(true);
    try {
      const res = await fetch(`/api/challenges/${slug}/leaderboard?period=${next}`);
      if (res.ok) setEntries((await res.json()).entries);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold tracking-tight">Leaderboard</h2>
        <div className="flex rounded-full bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          {(["all", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => choose(value)}
              className={`rounded-full px-3 py-1.5 transition ${
                period === value
                  ? "bg-orange-500 text-white"
                  : "text-slate-600 hover:text-orange-500 dark:text-slate-300"
              }`}
            >
              {value === "all" ? "All time" : "This month"}
            </button>
          ))}
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No verified times yet. Be the first on the board.
        </p>
      ) : (
        <ol className={`divide-y divide-slate-100 dark:divide-slate-800 ${loading ? "opacity-50" : ""}`}>
          {entries.map((entry) => {
            const userId = entry.participantKey.startsWith("u:")
              ? entry.participantKey.slice(2)
              : null;
            return (
              <li key={entry.attemptId} className="flex items-center gap-4 py-3">
                <span className="w-8 text-center font-mono text-sm font-bold text-orange-500">
                  {entry.rank}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {userId ? (
                      <Link href={`/creators/${userId}`} className="hover:text-orange-500">
                        {entry.displayName}
                      </Link>
                    ) : entry.displayName}
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{entry.massErrorPct.toFixed(2)}% off target</span>
                    {entry.isGuest && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                        Guest
                      </span>
                    )}
                    {entry.reviewed && (
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                        Reviewed
                      </span>
                    )}
                  </p>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums">{entry.formattedTime}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
