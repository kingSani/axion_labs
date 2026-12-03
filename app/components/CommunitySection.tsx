import Link from "next/link";

const communityLinks = [
  {
    title: "Modelling challenges",
    description: "Build to a brief, hit the target mass, and compare your time on the leaderboard.",
    href: "/challenges",
    tag: "Compete",
    icon: "⌁",
  },
  {
    title: "Community gallery",
    description: "Explore finished models, technical drawings, and projects shared by the community.",
    href: "/gallery",
    tag: "Explore",
    icon: "▧",
  },
  {
    title: "Monthly themes",
    description: "See this month’s design prompt and browse entries from past themes.",
    href: "/gallery#themes",
    tag: "Create",
    icon: "◷",
  },
];

export default function CommunitySection() {
  return (
    <section id="community" className="bg-white px-6 py-24 dark:bg-slate-900/40">
      <div className="mx-auto max-w-7xl">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">Build together</p>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Community</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">Take on a challenge, share a design, or start with the latest monthly theme.</p>
          </div>
          <Link href="/challenges" className="text-sm font-semibold text-orange-500 hover:text-orange-600">Explore the community ↗</Link>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {communityLinks.map((item) => (
            <Link key={item.title} href={item.href} className="group rounded-3xl border border-slate-200 bg-slate-50 p-7 transition hover:-translate-y-1 hover:border-orange-300 hover:bg-orange-50/60 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-500/10 text-2xl text-orange-500">{item.icon}</span>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{item.tag}</span>
              </div>
              <h3 className="mt-8 text-xl font-semibold tracking-tight group-hover:text-orange-500">{item.title}</h3>
              <p className="mt-3 min-h-14 text-sm leading-6 text-slate-600 dark:text-slate-400">{item.description}</p>
              <span className="mt-6 inline-flex text-sm font-semibold text-orange-500">Explore ↗</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
