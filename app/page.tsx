import { Suspense } from "react";
import Headers from "./components/Headers";
import ServicesSection from "./components/ServicesSection";
import Footer from "./components/Footer";
import CTA from "./components/CTA";
import Hero from "./components/Hero";
import CommunitySection from "./components/CommunitySection";
import TeamSection from "./components/TeamSection";

export default function Home() {
  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navigation */}
      <Suspense fallback={null}>
        <Headers />
      </Suspense>

      {/* Hero */}
      <Hero />

      <Suspense
        fallback={
          <section
            id="community"
            className="bg-white px-6 py-24 dark:bg-slate-900/40"
          >
            <div className="mx-auto max-w-7xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
                Build together
              </p>
              <h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
                Community
              </h2>
              <p className="mt-4 text-sm text-slate-500">
                Loading live community highlights…
              </p>
              <div className="mt-10 grid gap-5 md:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-64 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-950"
                  />
                ))}
              </div>
            </div>
          </section>
        }
      >
        <CommunitySection />
      </Suspense>

      {/* Services */}
      <ServicesSection />
      <TeamSection />
      <CTA />

      {/* Footer */}
      <Footer />
    </main>
  );
}
