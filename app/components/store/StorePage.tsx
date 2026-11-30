"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Box, Search, X } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import ModelSidebar from "./ModelSidebar";
import type { StoreProduct } from "./types";

export default function StorePage({ products }: { products: StoreProduct[] }) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const [selected, setSelected] = useState<StoreProduct | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  // Clear any stale flag if the page loads on an entry that has it
  useEffect(() => {
    if (window.history.state?.modelOpen) {
      const { modelOpen, ...rest } = window.history.state;
      window.history.replaceState(rest, "");
    }
  }, []);

  // Mobile/browser back button closes the sidebar
  useEffect(() => {
    const onPopState = () => setSelected(null);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openModel = useCallback(
    (product: StoreProduct) => {
      // Only push when opening from closed; switching products reuses the entry
      if (!selected) {
        window.history.pushState(
          { ...window.history.state, modelOpen: true },
          "",
        );
      }
      setSelected(product);
    },
    [selected],
  );

  // X button / backdrop / Escape: go through history so there is one close path
  const closeModel = useCallback(() => {
    if (window.history.state?.modelOpen) {
      window.history.back(); // fires popstate -> setSelected(null)
    } else {
      setSelected(null);
    }
  }, []);

  const categories = useMemo(
    () => [
      "All",
      ...Array.from(new Set(products.map((product) => product.category))),
    ],
    [products],
  );

  const filtered = products.filter((product) => {
    const matchesCategory = category === "All" || product.category === category;
    const term = search.toLowerCase().trim();
    const matchesSearch =
      !term ||
      product.title.toLowerCase().includes(term) ||
      product.description.toLowerCase().includes(term);

    return matchesCategory && matchesSearch;
  });

  const handleSignOut = async () => {
    setIsSigningOut(true);

    try {
      const { error } = await authClient.signOut();

      if (error) {
        console.error("Sign out failed:", error);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Sign out failed:", error);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <>
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/80">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" aria-label="Axion Labs home">
            <Image
              src="/axion-logo.svg"
              alt="Axion Labs"
              width={48}
              height={48}
              priority
              className="h-11 w-11 object-contain"
            />
          </Link>

          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
            Model store
          </span>

          <div className="flex items-center gap-2 sm:gap-3">
            {!isPending &&
              (session ? (
                <>
                  <Link
                    href="/account"
                    className="hidden text-sm font-semibold text-slate-700 transition hover:text-orange-500 sm:block dark:text-slate-300"
                  >
                    My account
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-orange-500 hover:text-orange-500 disabled:opacity-50 sm:text-sm dark:border-slate-700 dark:text-slate-200"
                  >
                    {isSigningOut ? "Signing out..." : "Sign out"}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/auth/signin"
                    className="hidden rounded-full px-3 py-2 text-sm font-semibold text-slate-700 transition hover:text-orange-500 sm:block dark:text-slate-200"
                  >
                    Sign in
                  </Link>

                  <Link
                    href="/auth/signup"
                    className="rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-orange-600 sm:px-5 sm:text-sm"
                  >
                    Sign up
                  </Link>
                </>
              ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
              Explore the models
              <span className="text-orange-500">. Make them real.</span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-600 dark:text-slate-400 sm:text-base">
              Inspect each design in 3D, configure a physical print, and get an
              estimated price before placing your order.
            </p>
          </div>

          <label className="flex h-12 w-full items-center gap-3 rounded-full border border-slate-200 bg-white px-4 text-slate-400 shadow-sm lg:max-w-sm dark:border-slate-800 dark:bg-slate-900">
            <Search size={17} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search models"
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </label>
        </div>

        <div className="mt-10 flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                category === item
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-white text-slate-600 hover:text-orange-500 dark:bg-slate-900 dark:text-slate-400"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {filtered.length ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => openModel(product)}
                className="group overflow-hidden rounded-3xl bg-white text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5 dark:bg-slate-900"
              >
                <div className="relative flex h-64 items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-slate-200 to-orange-100 dark:from-slate-800 dark:via-slate-900 dark:to-orange-950/40">
                  <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(100,116,139,.2)_1px,transparent_1px),linear-gradient(90deg,rgba(100,116,139,.2)_1px,transparent_1px)] [background-size:24px_24px]" />

                  <div className="relative flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white/70 bg-white/70 text-orange-500 shadow-xl backdrop-blur-md transition duration-500 group-hover:rotate-6 group-hover:scale-110 dark:border-white/10 dark:bg-slate-950/60">
                    <Box size={42} strokeWidth={1.2} />
                  </div>

                  <span className="absolute bottom-4 left-4 rounded-full bg-white/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600 backdrop-blur dark:bg-slate-950/70 dark:text-slate-300">
                    Interactive 3D model
                  </span>

                  <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 transition group-hover:bg-orange-500 group-hover:text-white dark:bg-slate-950 dark:text-white">
                    <ArrowUpRight size={17} />
                  </span>
                </div>

                <div className="p-6">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-orange-500">
                    {product.category}
                  </p>

                  <h2 className="mt-2 text-xl font-semibold tracking-tight">
                    {product.title}
                  </h2>

                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    {product.description}
                  </p>

                  <p className="mt-6 text-xs font-semibold text-slate-900 dark:text-white">
                    Inspect model <span className="text-orange-500">↗</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-12 rounded-3xl border border-dashed border-slate-300 px-6 py-20 text-center dark:border-slate-700">
            <Box className="mx-auto text-slate-400" size={32} />
            <p className="mt-4 font-semibold">No models found</p>
            <p className="mt-2 text-sm text-slate-500">
              Try another search or category.
            </p>
          </div>
        )}
      </main>

      {selected && <ModelSidebar product={selected} onClose={closeModel} />}
    </>
  );
}
