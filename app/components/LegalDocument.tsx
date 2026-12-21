import Link from "next/link";
import { Suspense } from "react";
import Headers from "./Headers";
import Footer from "./Footer";

export type LegalBullet = {
  lead?: string;
  text: string;
};

export type LegalSection = {
  id: string;
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: LegalBullet[];
  closing?: string;
  callout?: {
    label: string;
    text: string;
  };
};

type LegalDocumentProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  effectiveDate: string;
  currentPath: "/privacy" | "/terms";
  sections: LegalSection[];
};

const tabs: { href: "/privacy" | "/terms"; label: string }[] = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
];

export default function LegalDocument({
  eyebrow,
  title,
  subtitle,
  effectiveDate,
  currentPath,
  sections,
}: LegalDocumentProps) {
  const sibling =
    currentPath === "/privacy"
      ? { href: "/terms", label: "Read Terms & Conditions" }
      : { href: "/privacy", label: "Read Privacy Policy" };

  return (
    <main className="flex min-h-screen flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>

      <div className="mx-auto w-full max-w-7xl flex-1 px-6 pb-20 pt-8">
        {/* Hero / Header */}
        <header className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7 dark:text-slate-400">
            {subtitle}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
              Effective: {effectiveDate}
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
              Website:{" "}
              <a
                href="https://axelabs.org"
                className="ml-1 font-semibold text-orange-600 hover:underline dark:text-orange-400"
              >
                axelabs.org
              </a>
            </span>
            <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
              Contact:{" "}
              <a
                href="mailto:hello@axelabs.org"
                className="ml-1 font-semibold text-orange-600 hover:underline dark:text-orange-400"
              >
                hello@axelabs.org
              </a>
            </span>
          </div>

          {/* Switcher between Privacy & Terms */}
          <nav
            aria-label="Legal documents"
            className="mt-6 inline-flex rounded-full bg-white p-1 shadow-sm dark:bg-slate-900"
          >
            {tabs.map((tab) => {
              const active = tab.href === currentPath;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white transition"
                      : "rounded-full px-4 py-2 text-xs font-semibold text-slate-600 transition hover:text-orange-500 dark:text-slate-300 dark:hover:text-orange-400"
                  }
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </header>

        {/* Body Layout */}
        <div className="mt-10 grid gap-8 lg:grid-cols-[260px_1fr] lg:items-start">
          {/* Table of Contents */}
          <aside className="rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-8 dark:bg-slate-900">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              On this page
            </p>
            <ol className="mt-4 space-y-2 text-sm">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="group flex items-start gap-2.5 rounded-xl px-2 py-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-orange-600 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-orange-400"
                  >
                    <span className="mt-0.5 font-mono text-xs font-bold text-orange-500">
                      {section.number}
                    </span>
                    <span className="leading-5">{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>

            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Link
                href={sibling.href}
                className="inline-flex items-center text-xs font-semibold text-orange-600 transition hover:text-orange-500 dark:text-orange-400"
              >
                {sibling.label} &rarr;
              </Link>
            </div>
          </aside>

          {/* Document Sections */}
          <article className="space-y-6">
            <div className="divide-y divide-slate-100 rounded-3xl bg-white px-6 py-4 shadow-sm sm:px-10 sm:py-6 dark:divide-slate-800 dark:bg-slate-900">
              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-8 py-6 first:pt-2 last:pb-2"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-500/10 font-mono text-xs font-bold text-orange-600 dark:text-orange-400">
                      {section.number}
                    </span>
                    <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                      {section.title}
                    </h2>
                  </div>

                  {section.paragraphs?.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="mt-3 text-sm leading-6 text-slate-600 sm:text-[15px] sm:leading-7 dark:text-slate-300"
                    >
                      {paragraph}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-4 space-y-2.5 text-sm leading-6 text-slate-600 sm:text-[15px] sm:leading-7 dark:text-slate-300">
                      {section.bullets.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span
                            aria-hidden="true"
                            className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500"
                          />
                          <span>
                            {bullet.lead && (
                              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                                {bullet.lead}:{" "}
                              </strong>
                            )}
                            {bullet.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.callout && (
                    <div className="mt-5 rounded-2xl border border-orange-200/80 bg-orange-50/70 px-4 py-3.5 text-sm leading-6 text-slate-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-slate-200">
                      <span className="font-semibold text-orange-700 dark:text-orange-400">
                        {section.callout.label}:{" "}
                      </span>
                      {section.callout.text}
                    </div>
                  )}

                  {section.closing && (
                    <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-[15px] sm:leading-7 dark:text-slate-300">
                      {section.closing}
                    </p>
                  )}
                </section>
              ))}
            </div>

            {/* Bottom Contact Card */}
            <div className="flex flex-col justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8 dark:bg-slate-900">
              <div>
                <h2 className="text-base font-semibold tracking-tight">
                  Questions, deletion requests, or takedown notices?
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Reach the Axion Engineering Labs team directly at{" "}
                  <a
                    href="mailto:hello@axelabs.org"
                    className="font-semibold text-orange-600 hover:underline dark:text-orange-400"
                  >
                    hello@axelabs.org
                  </a>
                  .
                </p>
              </div>
              <a
                href="mailto:hello@axelabs.org"
                className="inline-flex shrink-0 items-center justify-center rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Contact AXE Labs
              </a>
            </div>
          </article>
        </div>
      </div>

      <Footer />
    </main>
  );
}
