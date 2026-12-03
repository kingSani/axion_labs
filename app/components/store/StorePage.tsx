"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Box, ChevronDown, Search, User, X } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import ModelSidebar from "./ModelSidebar";
import type { StoreProduct } from "./types";

export default function StorePage({ products }: { products: StoreProduct[] }) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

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

  // Close mobile account dropdown on outside click/touch or Escape
  useEffect(() => {
    if (!accountMenuOpen) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  const openModel = useCallback(
    (product: StoreProduct) => {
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

  const closeModel = useCallback(() => {
    if (window.history.state?.modelOpen) {
      window.history.back();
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
      <header className="relative z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/80">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-8 sm:py-4">
          <Link href="/" aria-label="Axion Labs home" className="shrink-0">
            <Image
              src="/axion-logo.svg"
              alt="Axion Labs"
              width={48}
              height={48}
              priority
              className="h-10 w-10 object-contain sm:h-11 sm:w-11"
            />
          </Link>

          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-orange-500 sm:text-xs sm:tracking-[0.2em]">Model store</span>
            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-orange-500 dark:text-slate-300">Community<ChevronDown size={13} className="transition group-open:rotate-180" /></summary>
              <div className="absolute left-1/2 top-full z-40 mt-2 w-44 -translate-x-1/2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <Link href="/challenges" className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-50 hover:text-orange-500 dark:hover:bg-slate-800">Challenges</Link>
                <Link href="/gallery" className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-50 hover:text-orange-500 dark:hover:bg-slate-800">Gallery</Link>
                <Link href="/gallery#themes" className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-50 hover:text-orange-500 dark:hover:bg-slate-800">Monthly themes</Link>
              </div>
            </details>
          </div>

          <div
            ref={accountMenuRef}
            className="relative flex shrink-0 items-center gap-2 sm:gap-3"
          >
            {!isPending &&
              (session ? (
                <>
                  {/* Desktop */}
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
                    className="hidden rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-orange-500 hover:text-orange-500 disabled:opacity-50 sm:inline-flex dark:border-slate-700 dark:text-slate-200"
                  >
                    {isSigningOut ? "Signing out..." : "Sign out"}
                  </button>

                  {/* Mobile dropdown only */}
                  <div className="sm:hidden">
                    <button
                      type="button"
                      aria-expanded={accountMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => setAccountMenuOpen((prev) => !prev)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <User size={15} />
                      <span>Account</span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform ${accountMenuOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {accountMenuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-44 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                      >
                        <Link
                          href="/account"
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="block px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-orange-500 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          My account
                        </Link>

                        <button
                          type="button"
                          role="menuitem"
                          disabled={isSigningOut}
                          onClick={() => {
                            setAccountMenuOpen(false);
                            void handleSignOut();
                          }}
                          className="block w-full px-4 py-2.5 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-orange-500 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {isSigningOut ? "Signing out..." : "Sign out"}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Desktop */}
                  <Link
                    href="/auth/signin"
                    className="hidden rounded-full px-3 py-2 text-sm font-semibold text-slate-700 transition hover:text-orange-500 sm:block dark:text-slate-200"
                  >
                    Sign in
                  </Link>

                  <Link
                    href="/auth/signup"
                    className="hidden rounded-full bg-orange-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-orange-600 sm:inline-flex"
                  >
                    Sign up
                  </Link>

                  {/* Mobile dropdown only */}
                  <div className="sm:hidden">
                    <button
                      type="button"
                      aria-expanded={accountMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => setAccountMenuOpen((prev) => !prev)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-600"
                    >
                      <span>Account</span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform ${accountMenuOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {accountMenuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-40 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                      >
                        <Link
                          href="/auth/signin"
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="block px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-orange-500 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          Sign in
                        </Link>

                        <Link
                          href="/auth/signup"
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="block px-4 py-2.5 text-sm font-semibold text-orange-500 transition hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Sign up
                        </Link>
                      </div>
                    )}
                  </div>
                </>
              ))}
          </div>
        </nav>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-2 sm:px-8">
        <Link href="/" className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-orange-500 dark:text-slate-400"><ArrowLeft size={14} /> Back to home</Link>
      </div>

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-8 sm:pb-24 sm:pt-20">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end lg:gap-8">
          <div>
            <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-6xl">
              Explore the models
              <span className="text-orange-500">. Make them real.</span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600 dark:text-slate-400 sm:mt-5 sm:text-base">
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
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            )}
          </label>
        </div>

        <div className="mt-8 flex flex-wrap gap-2 sm:mt-10">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`min-h-10 rounded-full px-4 py-2 text-xs font-semibold transition ${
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
          <div className="mt-6 grid gap-4 sm:mt-8 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
            {filtered.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => openModel(product)}
                className="group overflow-hidden rounded-3xl bg-white text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5 dark:bg-slate-900"
              >
                <div className="relative flex h-56 items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-slate-200 to-orange-100 sm:h-64 dark:from-slate-800 dark:via-slate-900 dark:to-orange-950/40">
                  <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(100,116,139,.2)_1px,transparent_1px),linear-gradient(90deg,rgba(100,116,139,.2)_1px,transparent_1px)] [background-size:24px_24px]" />

                  <div className="relative flex h-24 w-24 items-center justify-center rounded-[2rem] border border-white/70 bg-white/70 text-orange-500 shadow-xl backdrop-blur-md transition duration-500 group-hover:rotate-6 group-hover:scale-110 dark:border-white/10 dark:bg-slate-950/60">
                    <Box size={42} strokeWidth={1.2} />
                  </div>

                  <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 transition group-hover:bg-orange-500 group-hover:text-white dark:bg-slate-950 dark:text-white">
                    <ArrowUpRight size={17} />
                  </span>
                </div>

                <div className="p-5 sm:p-6">
                  <h2 className="mt-1 text-lg font-semibold tracking-tight sm:mt-2 sm:text-xl">
                    {product.title}
                  </h2>

                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    {product.description}
                  </p>

                  <p className="mt-5 text-xs font-semibold text-slate-900 sm:mt-6 dark:text-white">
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
