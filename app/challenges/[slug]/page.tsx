import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { Zap } from "lucide-react";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import Headers from "@/app/components/Headers";
import ShareButton from "@/app/components/ShareButton";
import ChallengeAttempt from "@/app/components/challenges/ChallengeAttempt";
import ChallengeDrawing from "@/app/components/challenges/ChallengeDrawing";
import { InfoPopover } from "@/app/components/challenges/ChallengeExplainer";
import LeaderboardTable from "@/app/components/challenges/LeaderboardTable";
import { getChallengeLeaderboardWithRanks } from "@/lib/badges/queries";
import { publicUrl } from "@/lib/gallery/keys";

const diffPill: Record<string, string> = {
  beginner: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  intermediate: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  advanced: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

async function ChallengeContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(
      and(eq(challengesTable.slug, slug), eq(challengesTable.isActive, true)),
    )
    .limit(1);
  if (!challenge) notFound();

  const entries = await getChallengeLeaderboardWithRanks(challenge.id, "all");

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/challenges"
        className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-slate-600 shadow-sm transition hover:text-orange-500 dark:bg-slate-900 dark:text-slate-300"
      >
        ← All challenges
      </Link>

      <div className="mt-5 rounded-[2rem] border-2 border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${diffPill[challenge.difficulty] ?? diffPill.beginner}`}
          >
            <Zap size={12} /> {challenge.difficulty}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {challenge.material} · {Number(challenge.densityGCm3)} g/cm³
          </span>
          <InfoPopover
            label="Explain material density calculation"
            title="Mass = Volume × Density"
            body={`Set your CAD units to millimetres and export a closed (watertight) STL. We compute volume in cm³ and multiply by ${Number(challenge.densityGCm3)} g/cm³ to check if you hit within ±${Number(challenge.tolerancePct)}% of target mass.`}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {challenge.title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {challenge.description}
            </p>
          </div>
          <ShareButton
            title={`${challenge.title} — Axion Labs CAD Challenge`}
            text={challenge.description}
            path={`/challenges/${challenge.slug}`}
            label="Share sprint"
          />
        </div>
      </div>

      <ChallengeDrawing
        title={challenge.title}
        slug={challenge.slug}
        material={challenge.material}
        drawingUrl={challenge.drawingSvgKey ? publicUrl(challenge.drawingSvgKey) : undefined}
      />

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <ChallengeAttempt
          slug={challenge.slug}
          material={challenge.material}
          targetMassG={Number(challenge.targetMassG)}
          tolerancePct={Number(challenge.tolerancePct)}
          randomiseTarget={challenge.randomiseTarget}
        />
        <LeaderboardTable slug={challenge.slug} initialEntries={entries} />
      </div>
    </div>
  );
}

export default function ChallengePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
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
        <ChallengeContent params={params} />
      </Suspense>
    </main>
  );
}
