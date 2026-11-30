"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function Headers() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);

    try {
      await authClient.signOut();
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Sign out failed:", error);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header className="relative z-20">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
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

        <div className="hidden items-center gap-9 text-sm font-medium text-slate-600 md:flex dark:text-slate-400">
          <Link href="/store" className="transition hover:text-orange-500">
            3D Store
          </Link>
          <a href="#services" className="transition hover:text-orange-500">
            Services
          </a>
          <a href="#about" className="transition hover:text-orange-500">
            About
          </a>
        </div>

        <div className="flex items-center gap-3">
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
                  className="rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-orange-500 hover:text-orange-500 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
                >
                  {isSigningOut ? "Signing out..." : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/auth/signin"
                  className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:text-orange-500 sm:block dark:text-slate-200"
                >
                  Sign in
                </Link>

                <Link
                  href="/auth/signup"
                  className="rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
                >
                  Sign up
                </Link>
              </>
            ))}
        </div>
      </nav>
    </header>
  );
}
