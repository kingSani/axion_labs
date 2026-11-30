import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";

export default function AccountSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading account dashboard"
      className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
    >
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-8">
          <Link href="/" aria-label="Axion Labs home">
            <Image
              src="/axion-logo.svg"
              alt="Axion Labs"
              width={42}
              height={42}
              className="h-10 w-10 object-contain"
              priority
            />
          </Link>
          <Link
            href="/store"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-orange-500 dark:text-slate-300"
          >
            <ArrowLeft size={16} /> Back to store
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl animate-pulse gap-6 px-4 py-6 sm:gap-8 sm:px-8 sm:py-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:py-12">
        <aside className="space-y-4 sm:space-y-6">
          <div className="rounded-3xl bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-900">
            <div className="flex items-center gap-3.5 lg:block">
              <div className="h-11 w-11 shrink-0 rounded-2xl bg-orange-500/15 sm:h-12 sm:w-12" />
              <div className="min-w-0 flex-1 lg:mt-4">
                <div className="h-5 w-32 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="mt-2 h-3.5 w-40 rounded-md bg-slate-200/80 dark:bg-slate-800/80" />
              </div>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-hidden rounded-2xl bg-white p-1.5 shadow-sm sm:gap-2 sm:rounded-3xl sm:p-2 lg:flex-col dark:bg-slate-900">
            <div className="h-11 w-24 shrink-0 rounded-xl bg-orange-500/20 sm:w-28 sm:rounded-2xl lg:w-full" />
            <div className="h-11 w-24 shrink-0 rounded-xl bg-slate-100 sm:rounded-2xl lg:w-full dark:bg-slate-800/70" />
            <div className="h-11 w-28 shrink-0 rounded-xl bg-slate-100 sm:rounded-2xl lg:w-full dark:bg-slate-800/70" />
            <div className="h-11 w-24 shrink-0 rounded-xl bg-slate-100 sm:rounded-2xl lg:w-full dark:bg-slate-800/70" />
          </div>

          <div className="h-11 w-full rounded-2xl bg-slate-200/60 dark:bg-slate-900" />
        </aside>

        <section className="min-w-0">
          <div className="mb-6 sm:mb-8">
            <div className="h-3.5 w-28 rounded-md bg-orange-500/25" />
            <div className="mt-3 h-8 w-56 rounded-xl bg-slate-200 sm:h-10 sm:w-64 dark:bg-slate-800" />
            <div className="mt-3 h-4 w-80 max-w-full rounded-md bg-slate-200/80 dark:bg-slate-800/80" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-3xl bg-white p-5 shadow-sm sm:p-6 dark:bg-slate-900"
              >
                <div className="h-4 w-24 rounded-md bg-slate-200 dark:bg-slate-800" />
                <div className="mt-4 h-8 w-32 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-3 w-20 rounded-md bg-slate-100 dark:bg-slate-800/60" />
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-4 rounded-3xl bg-white p-5 shadow-sm sm:p-6 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="h-5 w-36 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-20 rounded-md bg-slate-100 dark:bg-slate-800/70" />
            </div>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
              >
                <div className="space-y-2">
                  <div className="h-4 w-44 rounded-md bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-28 rounded-md bg-slate-100 dark:bg-slate-800/70" />
                </div>
                <div className="h-6 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
