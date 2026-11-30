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
      {/* Keep real static header so navigation stays interactive while streaming */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 sm:px-8">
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
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-orange-500 dark:text-slate-300"
          >
            <ArrowLeft size={16} /> Back to store
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl animate-pulse gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:py-12">
        {/* Sidebar skeleton */}
        <aside className="space-y-6">
          {/* User card */}
          <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-900">
            <div className="h-12 w-12 rounded-2xl bg-orange-500/15" />
            <div className="mt-4 h-5 w-32 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="mt-2 h-3.5 w-40 rounded-md bg-slate-200/80 dark:bg-slate-800/80" />
          </div>

          {/* Nav items */}
          <div className="flex gap-2 overflow-hidden rounded-3xl bg-white p-2 shadow-sm lg:flex-col dark:bg-slate-900">
            <div className="h-11 w-28 shrink-0 rounded-2xl bg-orange-500/20 lg:w-full" />
            <div className="h-11 w-24 shrink-0 rounded-2xl bg-slate-100 lg:w-full dark:bg-slate-800/70" />
            <div className="h-11 w-28 shrink-0 rounded-2xl bg-slate-100 lg:w-full dark:bg-slate-800/70" />
            <div className="h-11 w-24 shrink-0 rounded-2xl bg-slate-100 lg:w-full dark:bg-slate-800/70" />
          </div>

          {/* Sign out button placeholder */}
          <div className="h-11 w-full rounded-2xl bg-slate-200/60 dark:bg-slate-900" />
        </aside>

        {/* Main workspace skeleton */}
        <section className="min-w-0">
          <div className="mb-8">
            <div className="h-3.5 w-28 rounded-md bg-orange-500/25" />
            <div className="mt-3 h-9 w-64 rounded-xl bg-slate-200 sm:h-10 dark:bg-slate-800" />
            <div className="mt-3 h-4 w-80 max-w-full rounded-md bg-slate-200/80 dark:bg-slate-800/80" />
          </div>

          {/* Stat cards row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-3xl bg-white p-6 shadow-sm dark:bg-slate-900"
              >
                <div className="h-4 w-24 rounded-md bg-slate-200 dark:bg-slate-800" />
                <div className="mt-4 h-8 w-32 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-3 w-20 rounded-md bg-slate-100 dark:bg-slate-800/60" />
              </div>
            ))}
          </div>

          {/* Recent orders / overview panel */}
          <div className="mt-6 space-y-4 rounded-3xl bg-white p-6 shadow-sm dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="h-5 w-36 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-20 rounded-md bg-slate-100 dark:bg-slate-800/70" />
            </div>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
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
