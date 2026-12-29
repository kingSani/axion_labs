"use client";

import { useCallback, useEffect, useState } from "react";

type TrackState = {
  cadence: string;
  cycle: {
    id: string;
    weekKey: string;
    track: "standard" | "difficult";
    startsAt: string;
    endsAt: string;
    status: string;
  } | null;
  challenge: {
    id: string;
    slug: string;
    title: string;
    drawingNumber: string | null;
    targetMassG: string;
    material: string;
    calibrated: boolean;
  } | null;
};

type ScheduleResponse = {
  tracks: {
    standard: TrackState;
    difficult: TrackState;
  };
};

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default function ChallengeSchedulePanel({
  onUpdated,
}: {
  onUpdated?: () => void;
}) {
  const [data, setData] = useState<ScheduleResponse | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/weekly-cycles", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as ScheduleResponse;
      setData(json);
    } catch {
      // Ignore transient load error
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/weekly-cycles", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ScheduleResponse | null) => {
        if (active && json) setData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function runAction(cycleId: string, action: "approve" | "reroll") {
    setBusyId(cycleId);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/weekly-cycles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cycleId, action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Action failed.");
      if (action === "approve") {
        setMsg(
          `Approved & launched! Auto-rotation is now active until ${fmtDate(json.endsAt)}.`,
        );
      } else {
        setMsg(`Swapped queued drawing to "${json.challengeTitle}".`);
      }
      await load();
      onUpdated?.();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update schedule.");
    } finally {
      setBusyId(null);
    }
  }

  if (!data) return null;

  const cards: { key: "standard" | "difficult"; heading: string; state: TrackState }[] = [
    { key: "standard", heading: "Bi-weekly Standard Track", state: data.tracks.standard },
    { key: "difficult", heading: "Monthly Difficult Track", state: data.tracks.difficult },
  ];

  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-orange-500">
            Automated Challenge Schedule
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            First launch requires manual approval. Every subsequent cycle rotates automatically relative to your approval time.
          </p>
        </div>
      </div>

      {msg && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          {msg}
        </p>
      )}
      {err && (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {err}
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {cards.map(({ key, heading, state }) => {
          const { cycle, challenge } = state;
          const isPending = cycle?.status === "pending_approval";
          const isActive = cycle?.status === "active";

          return (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {heading}
                </span>
                {isPending ? (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    Needs approval
                  </span>
                ) : isActive ? (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    Live
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    Not queued
                  </span>
                )}
              </div>

              {cycle && challenge ? (
                <div className="mt-2 space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {challenge.drawingNumber ? `${challenge.drawingNumber} · ` : ""}
                    {challenge.title}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {challenge.material} · {Number(challenge.targetMassG)} g
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isPending
                      ? `Target launch: ${fmtDate(cycle.startsAt)} (waits for your click)`
                      : `Auto-rotates: ${fmtDate(cycle.endsAt)}`}
                  </p>
                  {isPending && (
                    <div className="flex flex-wrap gap-2 pt-1.5">
                      <button
                        type="button"
                        disabled={busyId === cycle.id}
                        onClick={() => void runAction(cycle.id, "approve")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {busyId === cycle.id ? "Launching…" : "Approve & Launch Now"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === cycle.id}
                        onClick={() => void runAction(cycle.id, "reroll")}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-orange-400 hover:text-orange-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        Swap drawing
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Run <code>npm run schedule:initial</code> or wait for Jan 4, 2027 to queue the first drawing.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
