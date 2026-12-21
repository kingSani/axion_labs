"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronDown, Menu, X } from "lucide-react";
import { authClient } from "@/lib/auth/client";

const navLinks: (
  | { href: string; label: string; children?: never }
  | { label: string; children: { href: string; label: string }[]; href?: never }
)[] = [
  // { href: "/store", label: "3D Store" },
  {
    label: "Community",
    children: [
      { href: "/challenges", label: "Challenges" },
      { href: "/gallery", label: "Gallery" },
      { href: "/gallery#themes", label: "Monthly themes" },
    ],
  },
  { href: "/#services", label: "Services" },
  { href: "/#about", label: "About" },
];

export default function Headers() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentSearch = searchParams.toString();
  const currentPath = `${pathname}${currentSearch ? `?${currentSearch}` : ""}`;
  const authNext = pathname.startsWith("/auth/")
    ? ""
    : `?next=${encodeURIComponent(currentPath)}`;
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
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
  }, [menuOpen]);

  const handleSignOut = async () => {
    setIsSigningOut(true);

    try {
      const { error } = await authClient.signOut();
      if (error) {
        console.error("Sign out failed:", error);
        return;
      }

      setMenuOpen(false);
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Sign out failed:", error);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header ref={headerRef} className="relative z-30">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 sm:py-5">
        <Link href="/" aria-label="Axion Labs home" className="shrink-0">
          <Image
            src="/axion-light.svg"
            alt="Axion Labs"
            width={48}
            height={48}
            preload
            className="h-10 w-10 object-contain sm:h-11 sm:w-11 dark:hidden"
          />
          <Image
            src="/axion-logo.svg"
            alt=""
            aria-hidden="true"
            width={48}
            height={48}
            className="hidden h-10 w-10 object-contain sm:h-11 sm:w-11 dark:block"
          />
        </Link>

        <div className="hidden items-center gap-9 text-sm font-medium text-slate-600 md:flex dark:text-slate-400">
          {navLinks.map((item) =>
            item.children ? (
              <details key={item.label} className="group relative">
                <summary className="flex cursor-pointer list-none items-center gap-1 transition hover:text-orange-500">
                  {item.label}
                  <ChevronDown
                    size={14}
                    className="transition group-open:rotate-180"
                  />
                </summary>
                <div className="absolute left-0 top-full z-40 mt-3 w-48 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  {item.children.map((child) => (
                    <Link
                      key={child.href}
                      href={child.href}
                      className="block rounded-xl px-3 py-2.5 text-sm transition hover:bg-slate-50 hover:text-orange-500 dark:hover:bg-slate-800"
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              </details>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className="transition hover:text-orange-500"
              >
                {item.label}
              </Link>
            ),
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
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
                  className="hidden rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-orange-500 hover:text-orange-500 disabled:opacity-50 sm:inline-flex dark:border-slate-700 dark:text-slate-200"
                >
                  {isSigningOut ? "Signing out..." : "Sign out"}
                </button>
              </>
            ) : (
              <>
                {/* Desktop */}
                <Link
                  href={`/auth/signin${authNext}`}
                  className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:text-orange-500 sm:block dark:text-slate-200"
                >
                  Sign in
                </Link>

                <Link
                  href={`/auth/signup${authNext}`}
                  className="hidden rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 sm:inline-flex"
                >
                  Sign up
                </Link>
              </>
            ))}

          {/* Mobile dropdown trigger */}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-header-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-orange-500 hover:text-orange-500 md:hidden dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200"
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
            <span>Menu</span>
            <ChevronDown
              size={14}
              className={`transition-transform ${menuOpen ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </nav>

      {pathname !== "/" && (
        <div className="mx-auto max-w-7xl px-4 pb-2 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-orange-500 dark:text-slate-400"
          >
            <ArrowLeft size={14} /> Back to home
          </Link>
        </div>
      )}

      {/* Mobile dropdown panel */}
      {menuOpen && (
        <div
          id="mobile-header-menu"
          className="mx-4 mt-1 rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur-xl md:hidden dark:border-slate-800 dark:bg-slate-950/95"
        >
          <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
            <div className="flex flex-col gap-1 pb-3">
              {navLinks
                .flatMap((item) =>
                  "children" in item && item.children ? item.children : [item],
                )
                .map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-orange-500 dark:text-slate-200 dark:hover:bg-slate-900"
                  >
                    {item.label}
                  </Link>
                ))}
            </div>

            {!isPending && (
              <div className="flex flex-col gap-2 pt-3">
                {session ? (
                  <>
                    <Link
                      href="/account"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-11 items-center justify-center rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700 dark:text-slate-100"
                    >
                      My account
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="flex min-h-11 items-center justify-center rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50 dark:bg-white dark:text-slate-900"
                    >
                      {isSigningOut ? "Signing out..." : "Sign out"}
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/auth/signin${authNext}`}
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-11 items-center justify-center rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700 dark:text-slate-100"
                    >
                      Sign in
                    </Link>
                    <Link
                      href={`/auth/signup${authNext}`}
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-11 items-center justify-center rounded-full bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
                    >
                      Sign up
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
