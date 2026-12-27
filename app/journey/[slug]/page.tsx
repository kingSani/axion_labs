import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import Headers from "@/app/components/Headers";
import ChallengeDrawing from "@/app/components/challenges/ChallengeDrawing";
import JourneySubmit from "@/app/components/journey/JourneySubmit";
import { resolveParticipant } from "@/lib/challenges/identity";
import { getJourneyRoadmap } from "@/lib/journey/queries";

async function JourneyLevelContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const participant = await resolveParticipant();
  const userId = participant.kind === "user" ? participant.userId : null;
  const roadmap = await getJourneyRoadmap(userId);

  const item = roadmap.items.find((entry) => entry.slug === slug);
  if (!item) notFound();

  const nextItem =
    roadmap.items.find((entry) => entry.level === item.level + 1) ?? null;

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/journey"
        className="text-sm font-bold text-slate-500 hover:text-emerald-600 dark:text-slate-400"
      >
        ← Back to Zero to Hero
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <span className="rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          Level {item.level} of {roadmap.totalCount}
        </span>
        <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {item.difficulty}
        </span>
        {item.drawingNumber && (
          <span className="font-mono text-xs font-bold text-slate-400">
            {item.drawingNumber}
          </span>
        )}
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {item.title}
      </h1>
      <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
        {item.description}
      </p>
      {item.skillFocus && (
        <p className="mt-2 text-sm font-bold text-orange-600 dark:text-orange-400">
          ✨ What you&apos;re practicing: {item.skillFocus}
        </p>
      )}

      {item.status === "locked" ? (
        <div className="mt-8 rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 dark:border-amber-900/50 dark:bg-amber-950/20">
          <h2 className="text-lg font-extrabold">Hold up — Level {item.level} is still locked! 🔒</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Knock out Level {item.requiresLevel} first and this one opens right up.
          </p>
          <Link
            href="/journey"
            className="mt-4 inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white hover:bg-orange-400"
          >
            Take me to my current level →
          </Link>
        </div>
      ) : (
        <>
          <ChallengeDrawing
            title={item.title}
            slug={item.slug}
            material={item.material}
            drawingUrl={item.drawingUrl}
          />

          <div className="mt-8 max-w-3xl">
            <JourneySubmit
              slug={item.slug}
              level={item.level}
              material={item.material}
              calibrated={item.calibrated}
              targetMassG={item.targetMassG}
              tolerancePct={item.tolerancePct}
              alreadyCompleted={item.status === "completed"}
              nextSlug={nextItem?.slug ?? null}
              nextTitle={nextItem?.title ?? null}
            />
          </div>
        </>
      )}
    </div>
  );
}

export default function JourneyLevelPage({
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
        <JourneyLevelContent params={params} />
      </Suspense>
    </main>
  );
}
