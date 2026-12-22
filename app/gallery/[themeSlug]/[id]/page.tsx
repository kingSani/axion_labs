import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Headers from "@/app/components/Headers";
import ShareButton from "@/app/components/ShareButton";
import SubmissionCard from "@/app/components/gallery/SubmissionCard";
import CommentsSection from "@/app/components/gallery/CommentsSection";
import LikeButton from "@/app/components/gallery/LikeButton";
import SubmissionViewer from "@/app/components/gallery/SubmissionViewer";
import { getCaller } from "@/lib/gallery/admin";
import { isUuid, monthLabel } from "@/lib/gallery/keys";
import {
  getPublishedSubmission,
  getSubmissionEngagement,
  listMoreByCreator,
} from "@/lib/gallery/queries";

async function SubmissionContent({
  params,
}: {
  params: Promise<{ themeSlug: string; id: string }>;
}) {
  const { themeSlug, id } = await params;
  if (!isUuid(id)) notFound();
  const found = await getPublishedSubmission(id);
  if (!found || found.theme.slug !== themeSlug) notFound();
  const { submission: s, theme } = found;
  const caller = await getCaller();
  const [more, engagement] = await Promise.all([
    s.userId ? listMoreByCreator(s.userId, s.id) : Promise.resolve([]),
    getSubmissionEngagement(s.id, caller.userId),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href={`/gallery/${theme.slug}`}
        className="text-sm font-semibold text-slate-500 hover:text-orange-500 dark:text-slate-400"
      >
        ← {monthLabel(theme.monthKey)} · {theme.title}
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <SubmissionViewer
          title={s.title}
          imageUrls={s.imageUrls}
          modelUrl={s.modelUrl}
          modelFormat={s.modelFormat as "stl" | "glb" | null}
        />

        <aside className="h-fit rounded-3xl bg-white p-6 shadow-sm sm:p-7 dark:bg-slate-900">
          {s.featured && (
            <span className="mb-3 inline-flex rounded-full bg-orange-500 px-3 py-1 text-[11px] font-bold text-white">
              Featured
            </span>
          )}
          <h1 className="text-2xl font-bold tracking-tight">{s.title}</h1>

          <div className="mt-4 flex items-center gap-3">
            <span
              className="grid h-10 w-10 place-items-center rounded-full bg-orange-500/10 text-sm font-bold text-orange-500"
              aria-hidden="true"
            >
              {s.creatorName.charAt(0).toUpperCase()}
            </span>
            <div>
              {s.userId ? (
                <Link href={`/creators/${s.userId}`} className="text-sm font-semibold hover:text-orange-500">
                  {s.creatorName}
                </Link>
              ) : (
                <p className="text-sm font-semibold">{s.creatorName}</p>
              )}
              {s.publishedAt && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Published{" "}
                  {new Intl.DateTimeFormat("en-GB", {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  }).format(s.publishedAt)}
                </p>
              )}
            </div>
          </div>

          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {s.description}
          </p>

          <dl className="mt-6 space-y-3 text-sm">
            {s.tools && (
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Made with
                </dt>
                <dd className="mt-0.5 font-medium">{s.tools}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Theme
              </dt>
              <dd className="mt-0.5 font-medium">
                <Link
                  href={`/gallery/${theme.slug}`}
                  className="hover:text-orange-500"
                >
                  {theme.title} · {monthLabel(theme.monthKey)}
                </Link>
              </dd>
            </div>
          </dl>

          {s.tags.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {s.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800"
                >
                  #{tag}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <LikeButton
          submissionId={s.id}
          initialCount={engagement.likeCount}
          initialLiked={engagement.likedByViewer}
          signedIn={Boolean(caller.userId)}
        />
        <ShareButton
          title={`${s.title} by ${s.creatorName} — Axion Labs Gallery`}
          text={s.description}
          path={`/gallery/${theme.slug}/${s.id}`}
          label="Share design"
        />
      </div>

      <CommentsSection
        submissionId={s.id}
        initialComments={engagement.comments}
        viewerUserId={caller.userId}
        viewerIsAdmin={caller.isAdmin}
      />

      {more.length > 0 && (
        <section className="mt-16">
          <h2 className="text-lg font-semibold tracking-tight">
            More from {s.creatorName}
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {more.map((m) => (
              <SubmissionCard key={m.id} {...m} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function SubmissionPage({
  params,
}: {
  params: Promise<{ themeSlug: string; id: string }>;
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
        <SubmissionContent params={params} />
      </Suspense>
    </main>
  );
}
