import Image from "next/image";
import Link from "next/link";

import { Suspense } from "react";
import NotFoundScene from "./components/NotFoundScene";
async function CurrentYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}
export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#080d17] text-white">
      {/* Background details */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500/[0.06] blur-[120px]" />

        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.4) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-7 sm:px-12 lg:px-20">
        <Link href="/" aria-label="Axion Labs home">
          <Image
            src="/axion-logo.svg"
            alt="Axion Labs"
            width={145}
            height={40}
            priority
            className="h-9 w-auto"
          />
        </Link>

        <span className="text-xs font-medium tracking-[0.2em] text-slate-500">
          ERROR 404
        </span>
      </header>

      {/* Main content */}
      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-16 pt-4 text-center">
        <div className="w-full max-w-3xl">
          <div className="-mb-12 sm:-mb-16">
            <NotFoundScene />
          </div>

          <div className="relative">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.35em] text-orange-400">
              Lost in space
            </p>

            <h1 className="text-[clamp(5rem,15vw,10rem)] font-bold leading-[0.85] tracking-[-0.09em] text-white">
              404
            </h1>

            <h2 className="mt-7 text-xl font-semibold tracking-tight sm:text-2xl">
              This page doesn&apos;t exist
            </h2>

            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-400 sm:text-base">
              Looks like you&apos;ve wandered into uncharted territory. The page
              you&apos;re looking for may have moved or no longer exists.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/"
                className="flex h-12 w-full items-center justify-center rounded-full bg-orange-500 px-8 text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-1 hover:bg-orange-400 hover:shadow-[0_8px_30px_rgba(249,115,22,0.25)] sm:w-auto"
              >
                Back to homepage
              </Link>

              <Link
                href="/gallery"
                className="flex h-12 w-full items-center justify-center rounded-full border border-white/10 px-8 text-sm font-semibold text-slate-300 transition-all duration-300 hover:border-white/30 hover:bg-white/5 sm:w-auto"
              >
                Explore the gallery
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 flex items-center justify-center px-6 py-6">
        <p className="text-xs tracking-wide text-slate-600">
          ©{" "}
          <Suspense fallback="2026">
            <CurrentYear />
          </Suspense>{" "}
          Axion Labs
        </p>
      </footer>
    </main>
  );
}
