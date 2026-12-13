import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getCommunitySummary } from "@/lib/community/queries";

export default async function CommunitySection() {
  await connection();
  const data = await getCommunitySummary();

  return (
    <section id="community" className="bg-white px-6 py-24 dark:bg-slate-900/40">
      <div className="mx-auto max-w-7xl">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
          Build together
        </p>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Community</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
              Take on a challenge, share a design, or start with the latest monthly theme.
            </p>
          </div>
          <Link href="/challenges" className="text-sm font-semibold text-orange-500 hover:text-orange-600">
            Explore the community ↗
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <div className="flex flex-col rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500/10 text-2xl text-orange-500">⌁</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Compete</span>
            </div>
            <h3 className="mt-6 text-xl font-semibold tracking-tight">Modelling challenges</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              Build to a brief, hit the target mass, and climb the standings.
            </p>
            {data.leaders.length ? (
              <ol className="mt-5 space-y-2 rounded-2xl bg-white p-3.5 text-xs dark:bg-slate-900">
                {data.leaders.map((leader) => (
                  <li key={`${leader.rank}-${leader.displayName}`} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      <span className="mr-2 font-mono font-bold text-orange-500">#{leader.rank}</span>
                      {leader.userId ? (
                        <Link href={`/creators/${leader.userId}`} className="font-semibold hover:text-orange-500">
                          {leader.displayName}
                        </Link>
                      ) : (
                        <span className="font-semibold">{leader.displayName}</span>
                      )}
                    </span>
                    <span className="font-mono font-bold text-slate-500">{leader.points} pts</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-5 text-xs text-slate-500">No verified challenge results yet.</p>
            )}
            <Link href="/challenges" className="mt-auto inline-flex pt-6 text-sm font-semibold text-orange-500 hover:text-orange-600">
              View challenges ↗
            </Link>
          </div>

          <div className="flex flex-col rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500/10 text-2xl text-orange-500">▧</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Explore</span>
            </div>
            <h3 className="mt-6 text-xl font-semibold tracking-tight">Community gallery</h3>
            {data.featured ? (
              <div className="mt-4 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
                <Link href={data.featured.href} className="relative block aspect-[16/9] bg-slate-200 dark:bg-slate-800">
                  <Image src={data.featured.coverUrl} alt={data.featured.title} fill unoptimized sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
                </Link>
                <div className="p-3">
                  <Link href={data.featured.href} className="block truncate text-sm font-semibold hover:text-orange-500">
                    {data.featured.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    by{" "}
                    {data.featured.userId ? (
                      <Link href={`/creators/${data.featured.userId}`} className="hover:text-orange-500">
                        {data.featured.creatorName}
                      </Link>
                    ) : data.featured.creatorName}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                Explore finished models, technical drawings, and projects shared by the community.
              </p>
            )}
            <Link href="/gallery" className="mt-auto inline-flex pt-6 text-sm font-semibold text-orange-500 hover:text-orange-600">
              Explore gallery ↗
            </Link>
          </div>

          <div className="flex flex-col rounded-3xl border border-slate-200 bg-slate-50 p-7 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500/10 text-2xl text-orange-500">◷</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {data.theme?.monthLabel ?? "Create"}
              </span>
            </div>
            <h3 className="mt-6 text-xl font-semibold tracking-tight">{data.theme?.title ?? "Monthly themes"}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {data.theme
                ? `${data.theme.count} published ${data.theme.count === 1 ? "entry" : "entries"} · Submissions open`
                : "See this month’s design prompt and browse entries from past themes."}
            </p>
            <div className="mt-auto flex flex-wrap gap-4 pt-6 text-sm font-semibold">
              <Link href={data.theme?.href ?? "/gallery#themes"} className="text-orange-500 hover:text-orange-600">
                {data.theme ? "Browse theme ↗" : "Browse themes ↗"}
              </Link>
              {data.theme?.submissionsOpen && (
                <Link href="/gallery/submit" className="text-slate-600 hover:text-orange-500 dark:text-slate-300">
                  Submit design
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
