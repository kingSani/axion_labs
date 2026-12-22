import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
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
        className="text-sm font-semibold text-slate-500 hover:text-orange-500 dark:text-slate-400"
      >
        ← All challenges
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
        {challenge.title}
      </h1>
      <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
        {challenge.description}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
        <span className="capitalize">
          {challenge.difficulty} · {challenge.material} · density{" "}
          {Number(challenge.densityGCm3)} g/cm³
        </span>
        <InfoPopover
          label="Explain material density calculation"
          title="Mass = Volume × Density"
          body={`Set your CAD units to millimetres and export a closed (watertight) STL. We compute volume in cm³ and multiply by ${Number(challenge.densityGCm3)} g/cm³ to check if you hit within ±${Number(challenge.tolerancePct)}% of target mass.`}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ShareButton
          title={`${challenge.title} — Axion Labs CAD Challenge`}
          text={challenge.description}
          path={`/challenges/${challenge.slug}`}
          label="Share challenge"
        />
      </div>

      <ChallengeDrawing
        title={challenge.title}
        slug={challenge.slug}
        material={challenge.material}
        drawingUrl={challenge.drawingSvgKey ? publicUrl(challenge.drawingSvgKey) : undefined}
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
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
