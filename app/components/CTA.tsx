import { SectionLabel } from "./LandingComponents";

export default function CTA() {
  return (
    <section className="px-6 pb-24">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-slate-900 px-8 py-16 text-white sm:px-14 sm:py-20 dark:bg-slate-800">
        <div className="pointer-events-none absolute -right-20 -top-32 h-96 w-96 rounded-full bg-orange-500/20 blur-[100px]" />

        <div className="relative z-10 max-w-2xl">
          <SectionLabel>Start building</SectionLabel>

          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Ready to build with the community?
          </h2>

          <p className="mt-6 max-w-lg leading-8 text-slate-300">
            Take on a timed CAD challenge, share your latest render or 3D model, and get feedback from fellow makers.
          </p>

          <a
            href="/auth/signup"
            className="mt-9 inline-flex rounded-full bg-orange-500 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Join Axion Labs ↗
          </a>
        </div>
      </div>
    </section>
  );
}
