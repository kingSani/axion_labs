#!/usr/bin/env python3
"""
Axion Engineering Labs (AXE Labs) — Community & UX Updates Installer

Applies the following enhancements to the kingSani/axion_labs Next.js repo:
  1. Sticky navigation header across all pages (and fixes homepage overflow-hidden).
  2. Community dropdown auto-hides on focus change (blur), outside click, Escape, or route change.
  3. Awards global points for published gallery submissions (+25 pts, +15 featured bonus),
     retroactively counting all already-submitted published designs.
  4. Adds threaded comment replies under gallery posts (DB schema, SQL migration, API, and UI).
  5. Adds short UX pop-up explainers in the Challenges section (automatic first-visit quick guide
     + accessible hover/focus/tap tooltips on key CAD challenge mechanics).
  6. Displays likes count in the gallery general overview (theme cards, submission cards,
     homepage themes, and creator profiles).

Usage:
    python3 install_community_ux_updates.py                    # Run from repo root
    python3 install_community_ux_updates.py --repo-dir /path   # Target specific directory
    python3 install_community_ux_updates.py --dry-run          # Preview changes only
    python3 install_community_ux_updates.py --no-backup        # Skip .bak backup files
"""

from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# 1. NEW FILES
# ---------------------------------------------------------------------------

MIGRATION_SQL = r'''ALTER TABLE "gallery_comments"
  ADD COLUMN IF NOT EXISTS "parent_id" uuid
  REFERENCES "gallery_comments"("id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "gallery_comments_parent_idx"
  ON "gallery_comments" ("parent_id");
'''

APPLY_MIGRATION_SCRIPT = r'''import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

config({ path: ".env.local" });
config();

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in .env.local or environment.");
  }

  const sqlPath = join(
    process.cwd(),
    "db",
    "migrations",
    "20261221120000_gallery_comment_replies",
    "migration.sql",
  );
  const sql = readFileSync(sqlPath, "utf8");

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(sql);
    console.log("Applied gallery_comments parent_id migration successfully.");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
'''

CHALLENGE_EXPLAINER_TSX = r'''"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { HelpCircle, Info, Sparkles, X } from "lucide-react";

type InfoPopoverProps = {
  label: string;
  title: string;
  body: string;
  align?: "left" | "right" | "center";
  triggerText?: string;
};

export function InfoPopover({
  label,
  title,
  body,
  align = "left",
  triggerText,
}: InfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setPinned(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setPinned(false);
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
  }, [open]);

  const positionClass =
    align === "right"
      ? "right-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "left-0";

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setPinned(false);
        }
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={popoverId}
        onFocus={() => setOpen(true)}
        onClick={() => {
          setPinned((prev) => {
            const next = !prev;
            setOpen(next);
            return next;
          });
        }}
        className={
          triggerText
            ? "inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-orange-400 hover:text-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-orange-400"
            : "inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-orange-500/10 hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40 dark:text-slate-500 dark:hover:text-orange-400"
        }
      >
        <Info size={triggerText ? 13 : 14} aria-hidden="true" />
        {triggerText && <span>{triggerText}</span>}
      </button>

      {open && (
        <span
          id={popoverId}
          role="tooltip"
          className={`absolute top-full z-50 mt-2 block w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xl sm:w-72 dark:border-slate-700 dark:bg-slate-900 ${positionClass}`}
        >
          <span className="block text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </span>
          <span className="mt-1 block text-xs font-normal leading-5 text-slate-600 dark:text-slate-300">
            {body}
          </span>
        </span>
      )}
    </span>
  );
}

const GUIDE_STORAGE_KEY = "axion-challenges-guide-v1";
const subscribeNoop = () => () => {};
const isGuideDismissedInStorage = () => {
  try {
    return window.localStorage.getItem(GUIDE_STORAGE_KEY) === "dismissed";
  } catch {
    return true;
  }
};

export function ChallengesWelcomePopup() {
  const dismissedInStorage = useSyncExternalStore(
    subscribeNoop,
    isGuideDismissedInStorage,
    () => true,
  );
  const [override, setOverride] = useState<boolean | null>(null);
  const visible = override ?? !dismissedInStorage;

  function dismiss() {
    setOverride(false);
    try {
      window.localStorage.setItem(GUIDE_STORAGE_KEY, "dismissed");
    } catch {
      // Ignore storage errors.
    }
  }

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOverride(!visible)}
          aria-expanded={visible}
          className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1.5 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300 dark:hover:bg-orange-500/20"
        >
          <HelpCircle size={14} aria-hidden="true" />
          {visible ? "Hide quick guide" : "How challenges work"}
        </button>

        <InfoPopover
          label="Explain target mass and tolerance"
          triggerText="Target mass & ±%"
          title="How mass verification works"
          body="Axion measures the closed volume of your uploaded STL and multiplies it by the challenge material's density. Land within the ± tolerance to get verified."
        />

        <InfoPopover
          label="Explain screen recording and timing"
          triggerText="Recording & timer"
          title="Fair server-side timing"
          body="Your timer starts on our server once entire-screen sharing is confirmed and stops the moment you submit your STL. Recordings stay private to moderators."
        />

        <InfoPopover
          label="Explain global points"
          triggerText="How points add up"
          title="Challenges + Gallery points"
          body="Verified challenges award 100 pts for 1st, 80 for 2nd, 65 for 3rd, down to 5 pts. Published gallery designs also earn +25 pts (+15 bonus if featured)."
          align="right"
        />
      </div>

      {visible && (
        <div
          role="region"
          aria-label="How modelling challenges work"
          className="mt-4 rounded-3xl border border-orange-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-orange-500/25 dark:bg-slate-900"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-orange-600 dark:text-orange-400">
              <Sparkles size={14} aria-hidden="true" />
              <span>Quick start · 3 steps</span>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss quick guide"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X size={15} />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="font-mono text-xs font-bold text-orange-500">01 · Start &amp; record</p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Open a challenge, review the drawing, and share your <b>entire screen</b> to start the server timer.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="font-mono text-xs font-bold text-orange-500">02 · Model &amp; export STL</p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Build the part in mm to hit the target mass within the ± tolerance, then export a watertight STL.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="font-mono text-xs font-bold text-orange-500">03 · Rank &amp; earn points</p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Press Submit to lock your SHA-256 hash and stop the clock. Combine challenge runs with gallery posts to climb the board.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
'''

# ---------------------------------------------------------------------------
# 2. UPDATED FILES
# ---------------------------------------------------------------------------

HEADERS_TSX = r'''"use client";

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
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const [openDropdownState, setOpenDropdownState] = useState<{
    label: string;
    path: string;
  } | null>(null);
  const menuOpen = menuOpenPath === pathname;
  const openDropdown =
    openDropdownState?.path === pathname ? openDropdownState.label : null;
  const headerRef = useRef<HTMLElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close mobile menu and desktop dropdown on outside click, Escape, or window blur.
  useEffect(() => {
    if (!menuOpen && !openDropdown) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (menuOpen && headerRef.current && !headerRef.current.contains(target)) {
        setMenuOpenPath(null);
      }
      if (
        openDropdown &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setOpenDropdownState(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpenPath(null);
        setOpenDropdownState(null);
      }
    };

    const handleWindowBlur = () => {
      setOpenDropdownState(null);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [menuOpen, openDropdown]);

  const handleSignOut = async () => {
    setIsSigningOut(true);

    try {
      const { error } = await authClient.signOut();
      if (error) {
        console.error("Sign out failed:", error);
        return;
      }

      setMenuOpenPath(null);
      setOpenDropdownState(null);
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Sign out failed:", error);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-slate-200/70 bg-slate-100/85 backdrop-blur-xl transition-colors dark:border-slate-800/80 dark:bg-slate-950/85"
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 sm:py-3.5">
        <Link href="/" aria-label="Axion Labs home" className="shrink-0">
          <Image
            src="/axion-light.svg"
            alt="Axion Labs"
            width={48}
            height={48}
            preload
            className="h-9 w-9 object-contain sm:h-10 sm:w-10 dark:hidden"
          />
          <Image
            src="/axion-logo.svg"
            alt=""
            aria-hidden="true"
            width={48}
            height={48}
            className="hidden h-9 w-9 object-contain sm:h-10 sm:w-10 dark:block"
          />
        </Link>

        <div className="hidden items-center gap-9 text-sm font-medium text-slate-600 md:flex dark:text-slate-400">
          {navLinks.map((item) =>
            item.children ? (
              <div
                key={item.label}
                ref={dropdownRef}
                className="relative"
                onBlur={(event) => {
                  if (
                    !event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  ) {
                    setOpenDropdownState(null);
                  }
                }}
              >
                <button
                  type="button"
                  aria-expanded={openDropdown === item.label}
                  aria-haspopup="menu"
                  onClick={() =>
                    setOpenDropdownState((current) =>
                      current?.path === pathname && current.label === item.label
                        ? null
                        : { label: item.label, path: pathname },
                    )
                  }
                  className="flex cursor-pointer items-center gap-1 transition hover:text-orange-500 focus:text-orange-500 focus:outline-none"
                >
                  {item.label}
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${
                      openDropdown === item.label ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openDropdown === item.label && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full z-50 mt-3 w-48 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                  >
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        role="menuitem"
                        onClick={() => setOpenDropdownState(null)}
                        className="block rounded-xl px-3 py-2.5 text-sm transition hover:bg-slate-50 hover:text-orange-500 focus:bg-slate-50 focus:text-orange-500 focus:outline-none dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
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
                  className="hidden rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-orange-500 hover:text-orange-500 disabled:opacity-50 sm:inline-flex dark:border-slate-700 dark:text-slate-200"
                >
                  {isSigningOut ? "Signing out..." : "Sign out"}
                </button>
              </>
            ) : (
              <>
                {/* Desktop */}
                <Link
                  href={`/auth/signin${authNext}`}
                  className="hidden rounded-full px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-orange-500 sm:block dark:text-slate-200"
                >
                  Sign in
                </Link>

                <Link
                  href={`/auth/signup${authNext}`}
                  className="hidden rounded-full bg-orange-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-orange-600 sm:inline-flex"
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
            onClick={() =>
              setMenuOpenPath((current) =>
                current === pathname ? null : pathname,
              )
            }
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
            className="inline-flex min-h-8 items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-orange-500 dark:text-slate-400"
          >
            <ArrowLeft size={14} /> Back to home
          </Link>
        </div>
      )}

      {/* Mobile dropdown panel */}
      {menuOpen && (
        <div
          id="mobile-header-menu"
          className="mx-4 mb-3 mt-1 rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur-xl md:hidden dark:border-slate-800 dark:bg-slate-950/95"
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
                    onClick={() => setMenuOpenPath(null)}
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
                      onClick={() => setMenuOpenPath(null)}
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
                      onClick={() => setMenuOpenPath(null)}
                      className="flex min-h-11 items-center justify-center rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700 dark:text-slate-100"
                    >
                      Sign in
                    </Link>
                    <Link
                      href={`/auth/signup${authNext}`}
                      onClick={() => setMenuOpenPath(null)}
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
'''

LEADERBOARD_TS = r'''// Pure leaderboard logic for modelling challenges and community gallery points.
// No I/O, no framework imports, so it can be unit tested and reused on the server and in the UI.

export type AttemptStatus =
  | "pending"
  | "active"
  | "submitted"
  | "verified"
  | "rejected"
  | "flagged";

export type ReviewStatus = "none" | "approved" | "rejected";

export type AttemptRecord = {
  id: string;
  challengeId: string;
  /** "u:<userId>" for signed-in users, "g:<guestToken>" for guests. */
  participantKey: string;
  displayName: string;
  isGuest: boolean;
  status: AttemptStatus;
  massValid: boolean;
  /** Server-computed: submitted_at - started_at. */
  elapsedMs: number | null;
  submittedAt: Date | string | null;
  /** |mass - target| / target * 100 */
  massErrorPct: number | null;
  /** True when automated checks raised an integrity flag (share ended, etc.). */
  flagged: boolean;
  reviewStatus: ReviewStatus;
};

export type GallerySubmissionRecord = {
  id: string;
  userId: string;
  creatorName: string;
  featured: boolean;
  publishedAt: Date | string | null;
  createdAt: Date | string;
};

export type LeaderboardPeriod = "all" | "month";

export type LeaderboardEntry = {
  rank: number;
  participantKey: string;
  displayName: string;
  isGuest: boolean;
  attemptId: string;
  elapsedMs: number;
  formattedTime: string;
  massErrorPct: number;
  reviewed: boolean;
};

export type GlobalEntry = {
  rank: number;
  participantKey: string;
  displayName: string;
  isGuest: boolean;
  points: number;
  challengePoints: number;
  galleryPoints: number;
  challengesCompleted: number;
  gallerySubmissions: number;
  totalElapsedMs: number;
};

/** Points awarded per published gallery submission (retroactively applied to all published entries). */
export const GALLERY_SUBMISSION_POINTS = 25;
/** Bonus points awarded when a published gallery submission is featured. */
export const GALLERY_FEATURED_BONUS_POINTS = 15;

export function pointsForGallerySubmission(featured: boolean): number {
  return GALLERY_SUBMISSION_POINTS + (featured ? GALLERY_FEATURED_BONUS_POINTS : 0);
}

const toMs = (value: Date | string | null): number =>
  value === null ? Number.POSITIVE_INFINITY : new Date(value).getTime();

/** mm:ss.s (tenths, truncated). 83_450 -> "01:23.4" */
export function formatElapsed(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  const t = tenths % 10;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${t}`;
}

/**
 * An attempt counts only if it was verified, hit the target mass, has a real
 * time, and was not rejected by a reviewer. An integrity flag excludes it
 * unless a reviewer explicitly approved it.
 */
export function isEligible(a: AttemptRecord): boolean {
  if (a.status !== "verified") return false;
  if (!a.massValid) return false;
  if (a.elapsedMs === null || !Number.isFinite(a.elapsedMs) || a.elapsedMs <= 0) {
    return false;
  }
  if (a.reviewStatus === "rejected") return false;
  if (a.flagged && a.reviewStatus !== "approved") return false;
  return true;
}

/** Faster is better; ties fall back to earlier submission, then smaller mass error. */
function compareAttempts(a: AttemptRecord, b: AttemptRecord): number {
  const byTime = (a.elapsedMs as number) - (b.elapsedMs as number);
  if (byTime !== 0) return byTime;
  const bySubmitted = toMs(a.submittedAt) - toMs(b.submittedAt);
  if (bySubmitted !== 0) return bySubmitted;
  return (a.massErrorPct ?? Infinity) - (b.massErrorPct ?? Infinity);
}

export function startOfMonthUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function inPeriod(
  timestamp: Date | string | null,
  period: LeaderboardPeriod,
  now: Date,
): boolean {
  if (period === "all") return true;
  return toMs(timestamp) >= startOfMonthUtc(now).getTime();
}

/** Keep only each participant's single best eligible attempt. */
export function bestAttemptPerParticipant(
  attempts: AttemptRecord[],
): AttemptRecord[] {
  const best = new Map<string, AttemptRecord>();
  for (const a of attempts) {
    const current = best.get(a.participantKey);
    if (!current || compareAttempts(a, current) < 0) best.set(a.participantKey, a);
  }
  return [...best.values()];
}

/**
 * Leaderboard for ONE challenge.
 * Ordering uses the full tie-break chain, but equal elapsedMs share a rank
 * (competition ranking: 1, 2, 2, 4).
 */
export function buildLeaderboard(
  attempts: AttemptRecord[],
  options: { period?: LeaderboardPeriod; now?: Date } = {},
): LeaderboardEntry[] {
  const { period = "all", now = new Date() } = options;

  const eligible = attempts.filter(
    (a) => isEligible(a) && inPeriod(a.submittedAt, period, now),
  );
  const ordered = bestAttemptPerParticipant(eligible).sort(compareAttempts);

  const entries: LeaderboardEntry[] = [];
  ordered.forEach((a, index) => {
    const elapsedMs = a.elapsedMs as number;
    const previous = entries[index - 1];
    const rank =
      previous && previous.elapsedMs === elapsedMs ? previous.rank : index + 1;

    entries.push({
      rank,
      participantKey: a.participantKey,
      displayName: a.displayName,
      isGuest: a.isGuest,
      attemptId: a.id,
      elapsedMs,
      formattedTime: formatElapsed(elapsedMs),
      massErrorPct: a.massErrorPct ?? 0,
      reviewed: a.reviewStatus === "approved",
    });
  });

  return entries;
}

/** 1st=100, 2nd=80, 3rd=65, 4th=55, 5th=45, then tapering to a floor of 5. */
const POINTS_TABLE = [100, 80, 65, 55, 45, 40, 35, 30, 25, 20];

export function pointsForRank(rank: number): number {
  if (rank < 1) return 0;
  if (rank <= POINTS_TABLE.length) return POINTS_TABLE[rank - 1];
  return Math.max(5, 20 - (rank - POINTS_TABLE.length) * 5);
}

/**
 * Global leaderboard: sum of points from each challenge's leaderboard PLUS
 * points for published gallery submissions (retroactively counting all published designs).
 * Tie tests: more points, then more challenges completed, then more gallery submissions,
 * then lower total challenge time.
 */
export function buildGlobalLeaderboard(
  attempts: AttemptRecord[],
  options: {
    period?: LeaderboardPeriod;
    now?: Date;
    gallerySubmissions?: GallerySubmissionRecord[];
  } = {},
): GlobalEntry[] {
  const { period = "all", now = new Date(), gallerySubmissions = [] } = options;

  const byChallenge = new Map<string, AttemptRecord[]>();
  for (const a of attempts) {
    const list = byChallenge.get(a.challengeId) ?? [];
    list.push(a);
    byChallenge.set(a.challengeId, list);
  }

  const totals = new Map<string, Omit<GlobalEntry, "rank">>();
  for (const list of byChallenge.values()) {
    for (const entry of buildLeaderboard(list, { period, now })) {
      const current = totals.get(entry.participantKey) ?? {
        participantKey: entry.participantKey,
        displayName: entry.displayName,
        isGuest: entry.isGuest,
        points: 0,
        challengePoints: 0,
        galleryPoints: 0,
        challengesCompleted: 0,
        gallerySubmissions: 0,
        totalElapsedMs: 0,
      };
      const earned = pointsForRank(entry.rank);
      current.points += earned;
      current.challengePoints += earned;
      current.challengesCompleted += 1;
      current.totalElapsedMs += entry.elapsedMs;
      totals.set(entry.participantKey, current);
    }
  }

  for (const submission of gallerySubmissions) {
    if (!submission.userId) continue;
    const timestamp = submission.publishedAt ?? submission.createdAt;
    if (!inPeriod(timestamp, period, now)) continue;

    const participantKey = `u:${submission.userId}`;
    const current = totals.get(participantKey) ?? {
      participantKey,
      displayName: submission.creatorName,
      isGuest: false,
      points: 0,
      challengePoints: 0,
      galleryPoints: 0,
      challengesCompleted: 0,
      gallerySubmissions: 0,
      totalElapsedMs: 0,
    };
    const earned = pointsForGallerySubmission(submission.featured);
    current.points += earned;
    current.galleryPoints += earned;
    current.gallerySubmissions += 1;
    totals.set(participantKey, current);
  }

  const ordered = [...totals.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.challengesCompleted - a.challengesCompleted ||
      b.gallerySubmissions - a.gallerySubmissions ||
      a.totalElapsedMs - b.totalElapsedMs,
  );

  const result: GlobalEntry[] = [];
  ordered.forEach((row, index) => {
    const previous = result[index - 1];
    const sameAsPrevious =
      previous &&
      previous.points === row.points &&
      previous.challengesCompleted === row.challengesCompleted &&
      previous.gallerySubmissions === row.gallerySubmissions &&
      previous.totalElapsedMs === row.totalElapsedMs;
    result.push({ ...row, rank: sameAsPrevious ? previous.rank : index + 1 });
  });
  return result;
}
'''

CHALLENGES_QUERIES_TS = r'''import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  attemptsTable,
  challengesTable,
  gallerySubmissionsTable,
  userInNeonAuth,
} from "@/db/schema";
import {
  buildGlobalLeaderboard,
  buildLeaderboard,
  type AttemptRecord,
  type GallerySubmissionRecord,
  type LeaderboardPeriod,
} from "./leaderboard";
import { INVALIDATING_FLAGS } from "./constants";

function toRecord(row: typeof attemptsTable.$inferSelect): AttemptRecord {
  return {
    id: row.id,
    challengeId: row.challengeId,
    participantKey: row.userId
      ? `u:${row.userId}`
      : row.guestToken
        ? `g:${row.guestToken}`
        : `d:${row.id}`,
    displayName: row.displayName,
    isGuest: !row.userId && Boolean(row.guestToken),
    status: row.status as AttemptRecord["status"],
    massValid: row.massValid,
    elapsedMs: row.elapsedMs,
    submittedAt: row.submittedAt,
    massErrorPct: row.massErrorPct === null ? null : Number(row.massErrorPct),
    flagged: row.flags.some((f) => INVALIDATING_FLAGS.includes(f.type)),
    reviewStatus: row.reviewStatus as AttemptRecord["reviewStatus"],
  };
}

async function verifiedRecords(challengeId?: string) {
  if (challengeId) {
    const rows = await db
      .select()
      .from(attemptsTable)
      .where(
        and(
          eq(attemptsTable.status, "verified"),
          eq(attemptsTable.challengeId, challengeId),
        ),
      );
    return rows.map(toRecord);
  }

  const rows = await db
    .select({ attempt: attemptsTable })
    .from(attemptsTable)
    .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
    .where(
      and(
        eq(attemptsTable.status, "verified"),
        eq(challengesTable.isActive, true),
      ),
    );
  return rows.map((row) => toRecord(row.attempt));
}

async function publishedGalleryRecords(): Promise<GallerySubmissionRecord[]> {
  const rows = await db
    .select({
      id: gallerySubmissionsTable.id,
      userId: gallerySubmissionsTable.userId,
      creatorName: gallerySubmissionsTable.creatorName,
      userName: userInNeonAuth.name,
      featured: gallerySubmissionsTable.featured,
      publishedAt: gallerySubmissionsTable.publishedAt,
      createdAt: gallerySubmissionsTable.createdAt,
    })
    .from(gallerySubmissionsTable)
    .leftJoin(userInNeonAuth, eq(gallerySubmissionsTable.userId, userInNeonAuth.id))
    .where(
      and(
        eq(gallerySubmissionsTable.status, "published"),
        isNotNull(gallerySubmissionsTable.userId),
      ),
    );

  return rows
    .filter((row): row is typeof row & { userId: string } => Boolean(row.userId))
    .map((row) => ({
      id: row.id,
      userId: row.userId,
      creatorName: row.userName?.trim() || row.creatorName,
      featured: row.featured,
      publishedAt: row.publishedAt,
      createdAt: row.createdAt,
    }));
}

export async function getChallengeLeaderboard(
  challengeId: string,
  period: LeaderboardPeriod = "all",
) {
  return buildLeaderboard(await verifiedRecords(challengeId), { period });
}

export async function getGlobalLeaderboard(period: LeaderboardPeriod = "all") {
  const [attempts, gallerySubmissions] = await Promise.all([
    verifiedRecords(),
    publishedGalleryRecords(),
  ]);
  return buildGlobalLeaderboard(attempts, { period, gallerySubmissions });
}
'''

LEADERBOARD_TEST_TS = r'''import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildGlobalLeaderboard,
  buildLeaderboard,
  formatElapsed,
  GALLERY_FEATURED_BONUS_POINTS,
  GALLERY_SUBMISSION_POINTS,
  pointsForGallerySubmission,
  pointsForRank,
  type AttemptRecord,
  type GallerySubmissionRecord,
} from "./leaderboard";

let counter = 0;
function attempt(overrides: Partial<AttemptRecord> = {}): AttemptRecord {
  counter += 1;
  return {
    id: `a${counter}`,
    challengeId: "c1",
    participantKey: `u:user${counter}`,
    displayName: `User ${counter}`,
    isGuest: false,
    status: "verified",
    massValid: true,
    elapsedMs: 60_000,
    submittedAt: "2026-11-10T10:00:00.000Z",
    massErrorPct: 0.5,
    flagged: false,
    reviewStatus: "none",
    ...overrides,
  };
}

function gallerySub(
  overrides: Partial<GallerySubmissionRecord> = {},
): GallerySubmissionRecord {
  counter += 1;
  return {
    id: `g${counter}`,
    userId: `creator${counter}`,
    creatorName: `Creator ${counter}`,
    featured: false,
    publishedAt: "2026-11-10T10:00:00.000Z",
    createdAt: "2026-11-09T10:00:00.000Z",
    ...overrides,
  };
}

const NOW = new Date("2026-11-20T00:00:00.000Z");

describe("formatElapsed", () => {
  it("formats mm:ss.s and truncates to tenths", () => {
    assert.equal(formatElapsed(0), "00:00.0");
    assert.equal(formatElapsed(83_450), "01:23.4");
    assert.equal(formatElapsed(59_999), "00:59.9");
    assert.equal(formatElapsed(600_000), "10:00.0");
  });
});

describe("buildLeaderboard", () => {
  it("ranks faster times first", () => {
    const board = buildLeaderboard([
      attempt({ elapsedMs: 90_000, participantKey: "u:slow" }),
      attempt({ elapsedMs: 30_000, participantKey: "u:fast" }),
      attempt({ elapsedMs: 60_000, participantKey: "u:mid" }),
    ]);
    assert.deepEqual(
      board.map((e) => [e.participantKey, e.rank]),
      [["u:fast", 1], ["u:mid", 2], ["u:slow", 3]],
    );
  });

  it("keeps only each participant's best attempt", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "u:a", elapsedMs: 80_000, id: "slow" }),
      attempt({ participantKey: "u:a", elapsedMs: 40_000, id: "best" }),
      attempt({ participantKey: "u:b", elapsedMs: 50_000 }),
    ]);
    assert.equal(board.length, 2);
    assert.equal(board[0].attemptId, "best");
    assert.equal(board[0].rank, 1);
  });

  it("excludes invalid mass, unverified, and rejected attempts", () => {
    const board = buildLeaderboard([
      attempt({ massValid: false, elapsedMs: 1_000 }),
      attempt({ status: "submitted", elapsedMs: 2_000 }),
      attempt({ status: "rejected", elapsedMs: 3_000 }),
      attempt({ reviewStatus: "rejected", elapsedMs: 4_000 }),
      attempt({ elapsedMs: null }),
      attempt({ elapsedMs: 0 }),
      attempt({ elapsedMs: 70_000, participantKey: "u:ok" }),
    ]);
    assert.deepEqual(board.map((e) => e.participantKey), ["u:ok"]);
  });

  it("excludes flagged runs unless a reviewer approved them", () => {
    const board = buildLeaderboard([
      attempt({ flagged: true, elapsedMs: 10_000, participantKey: "u:flagged" }),
      attempt({
        flagged: true,
        reviewStatus: "approved",
        elapsedMs: 20_000,
        participantKey: "u:cleared",
      }),
    ]);
    assert.deepEqual(board.map((e) => e.participantKey), ["u:cleared"]);
    assert.equal(board[0].reviewed, true);
  });

  it("shares a rank on equal times (1, 2, 2, 4) and orders ties by submit time", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "u:a", elapsedMs: 30_000 }),
      attempt({
        participantKey: "u:b",
        elapsedMs: 40_000,
        submittedAt: "2026-11-10T12:00:00.000Z",
      }),
      attempt({
        participantKey: "u:c",
        elapsedMs: 40_000,
        submittedAt: "2026-11-10T11:00:00.000Z",
      }),
      attempt({ participantKey: "u:d", elapsedMs: 50_000 }),
    ]);
    assert.deepEqual(
      board.map((e) => [e.participantKey, e.rank]),
      [["u:a", 1], ["u:c", 2], ["u:b", 2], ["u:d", 4]],
    );
  });

  it("breaks a full tie by smaller mass error", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "u:loose", massErrorPct: 1.9 }),
      attempt({ participantKey: "u:tight", massErrorPct: 0.1 }),
    ]);
    assert.equal(board[0].participantKey, "u:tight");
  });

  it("includes guests and marks them", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "g:tok", isGuest: true, elapsedMs: 20_000 }),
      attempt({ participantKey: "u:reg", elapsedMs: 25_000 }),
    ]);
    assert.equal(board[0].isGuest, true);
    assert.equal(board[1].isGuest, false);
  });

  it("filters to the current month when asked", () => {
    const board = buildLeaderboard(
      [
        attempt({ participantKey: "u:old", submittedAt: "2026-10-31T23:59:59.000Z" }),
        attempt({ participantKey: "u:new", submittedAt: "2026-11-01T00:00:00.000Z" }),
      ],
      { period: "month", now: NOW },
    );
    assert.deepEqual(board.map((e) => e.participantKey), ["u:new"]);
  });
});

describe("global leaderboard", () => {
  it("awards points per challenge and sums them", () => {
    assert.equal(pointsForRank(1), 100);
    assert.equal(pointsForRank(2), 80);
    assert.equal(pointsForRank(3), 65);
    assert.equal(pointsForRank(11), 15);
    assert.equal(pointsForRank(99), 5);

    const board = buildGlobalLeaderboard([
      attempt({ challengeId: "c1", participantKey: "u:a", elapsedMs: 10_000 }),
      attempt({ challengeId: "c1", participantKey: "u:b", elapsedMs: 20_000 }),
      attempt({ challengeId: "c2", participantKey: "u:b", elapsedMs: 10_000 }),
      attempt({ challengeId: "c2", participantKey: "u:a", elapsedMs: 20_000 }),
      attempt({ challengeId: "c3", participantKey: "u:a", elapsedMs: 5_000 }),
    ]);
    assert.deepEqual(
      board.map((e) => [e.participantKey, e.points, e.rank]),
      [["u:a", 280, 1], ["u:b", 180, 2]],
    );
  });

  it("awards gallery points retroactively including for gallery-only creators", () => {
    assert.equal(pointsForGallerySubmission(false), GALLERY_SUBMISSION_POINTS);
    assert.equal(
      pointsForGallerySubmission(true),
      GALLERY_SUBMISSION_POINTS + GALLERY_FEATURED_BONUS_POINTS,
    );

    const board = buildGlobalLeaderboard(
      [
        attempt({ challengeId: "c1", participantKey: "u:alice", elapsedMs: 20_000 }),
      ],
      {
        gallerySubmissions: [
          gallerySub({ userId: "alice", creatorName: "Alice", featured: false }),
          gallerySub({ userId: "bob", creatorName: "Bob", featured: true }),
          gallerySub({ userId: "bob", creatorName: "Bob", featured: false }),
        ],
      },
    );

    assert.deepEqual(
      board.map((e) => [
        e.participantKey,
        e.points,
        e.challengePoints,
        e.galleryPoints,
        e.gallerySubmissions,
        e.rank,
      ]),
      [
        ["u:alice", 125, 100, 25, 1, 1],
        ["u:bob", 65, 0, 65, 2, 2],
      ],
    );
  });

  it("filters gallery submission points by month when period is month", () => {
    const board = buildGlobalLeaderboard([], {
      period: "month",
      now: NOW,
      gallerySubmissions: [
        gallerySub({
          userId: "old",
          creatorName: "Old",
          publishedAt: "2026-10-15T10:00:00.000Z",
        }),
        gallerySub({
          userId: "recent",
          creatorName: "Recent",
          publishedAt: "2026-11-05T10:00:00.000Z",
        }),
      ],
    });
    assert.deepEqual(board.map((e) => e.participantKey), ["u:recent"]);
  });
});
'''

GALLERY_QUERIES_TS = r'''import "server-only";
import { and, asc, count, desc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  galleryCommentsTable,
  galleryLikesTable,
  galleryThemesTable,
  gallerySubmissionsTable,
} from "@/db/schema";
import { modelFormatOf, publicUrl } from "./keys";

type SubmissionRow = typeof gallerySubmissionsTable.$inferSelect;

export type SubmissionCardData = {
  id: string;
  title: string;
  creatorName: string;
  creatorId: string | null;
  coverUrl: string;
  hasModel: boolean;
  featured: boolean;
  likeCount: number;
};

export const toCard = (
  row: SubmissionRow,
  likeCount = 0,
): SubmissionCardData => ({
  id: row.id,
  title: row.title,
  creatorName: row.creatorName,
  creatorId: row.userId,
  coverUrl: publicUrl(row.imageKeys[0]),
  hasModel: !!row.modelKey,
  featured: row.featured,
  likeCount,
});

const published = eq(gallerySubmissionsTable.status, "published");

export async function getLikeCountsBySubmissionIds(
  submissionIds: string[],
): Promise<Map<string, number>> {
  if (submissionIds.length === 0) return new Map();

  const rows = await db
    .select({
      submissionId: galleryLikesTable.submissionId,
      likeCount: count(),
    })
    .from(galleryLikesTable)
    .where(inArray(galleryLikesTable.submissionId, submissionIds))
    .groupBy(galleryLikesTable.submissionId);

  return new Map(rows.map((row) => [row.submissionId, Number(row.likeCount)]));
}

/** Newest month first. Includes per-theme design counts, total likes, and up to four cover images. */
export async function listThemesWithPreview() {
  const [themes, subs, themeLikes] = await Promise.all([
    db.select().from(galleryThemesTable).orderBy(desc(galleryThemesTable.monthKey)),
    db
      .select({
        themeId: gallerySubmissionsTable.themeId,
        imageKeys: gallerySubmissionsTable.imageKeys,
      })
      .from(gallerySubmissionsTable)
      .where(published)
      .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt)),
    db
      .select({
        themeId: gallerySubmissionsTable.themeId,
        likeCount: count(),
      })
      .from(galleryLikesTable)
      .innerJoin(
        gallerySubmissionsTable,
        eq(galleryLikesTable.submissionId, gallerySubmissionsTable.id),
      )
      .where(published)
      .groupBy(gallerySubmissionsTable.themeId),
  ]);

  const likesByTheme = new Map(
    themeLikes.map((row) => [row.themeId, Number(row.likeCount)]),
  );

  return themes.map((theme) => {
    const mine = subs.filter((s) => s.themeId === theme.id);
    return {
      ...theme,
      count: mine.length,
      likeCount: likesByTheme.get(theme.id) ?? 0,
      thumbnailUrl: theme.thumbnailKey ? publicUrl(theme.thumbnailKey) : null,
      covers: mine.slice(0, 4).map((s) => publicUrl(s.imageKeys[0])),
    };
  });
}

export async function getThemeBySlug(slug: string) {
  const [theme] = await db
    .select()
    .from(galleryThemesTable)
    .where(eq(galleryThemesTable.slug, slug))
    .limit(1);
  return theme ?? null;
}

/** Previous (older) and next (newer) month relative to the given theme. */
export async function getAdjacentThemes(monthKey: string) {
  const all = await db
    .select({
      slug: galleryThemesTable.slug,
      title: galleryThemesTable.title,
      monthKey: galleryThemesTable.monthKey,
    })
    .from(galleryThemesTable)
    .orderBy(asc(galleryThemesTable.monthKey));
  const i = all.findIndex((t) => t.monthKey === monthKey);
  return { older: i > 0 ? all[i - 1] : null, newer: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}

export async function listThemeSubmissions(themeId: string) {
  const rows = await db
    .select()
    .from(gallerySubmissionsTable)
    .where(and(eq(gallerySubmissionsTable.themeId, themeId), published))
    .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt));

  const likesMap = await getLikeCountsBySubmissionIds(rows.map((r) => r.id));
  return rows.map((row) => toCard(row, likesMap.get(row.id) ?? 0));
}

export async function getPublishedSubmission(id: string) {
  const [row] = await db
    .select({ submission: gallerySubmissionsTable, theme: galleryThemesTable })
    .from(gallerySubmissionsTable)
    .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
    .where(and(eq(gallerySubmissionsTable.id, id), published))
    .limit(1);
  if (!row) return null;
  const { submission: s, theme } = row;
  return {
    theme,
    submission: {
      id: s.id,
      userId: s.userId,
      title: s.title,
      description: s.description,
      tools: s.tools,
      tags: s.tags,
      creatorName: s.creatorName,
      featured: s.featured,
      publishedAt: s.publishedAt,
      imageUrls: s.imageKeys.map(publicUrl),
      modelUrl: s.modelKey ? publicUrl(s.modelKey) : null,
      modelFormat: s.modelKey ? modelFormatOf(s.modelKey) : null,
    },
  };
}

/** Other published work by the same member, across all months. */
export async function listMoreByCreator(userId: string, excludeId: string) {
  const rows = await db
    .select({ submission: gallerySubmissionsTable, themeSlug: galleryThemesTable.slug })
    .from(gallerySubmissionsTable)
    .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
    .where(and(eq(gallerySubmissionsTable.userId, userId), published, ne(gallerySubmissionsTable.id, excludeId)))
    .orderBy(desc(gallerySubmissionsTable.publishedAt))
    .limit(4);

  const likesMap = await getLikeCountsBySubmissionIds(rows.map((r) => r.submission.id));
  return rows.map((r) => ({
    ...toCard(r.submission, likesMap.get(r.submission.id) ?? 0),
    themeSlug: r.themeSlug,
  }));
}

export async function listOpenThemes() {
  return db
    .select()
    .from(galleryThemesTable)
    .where(eq(galleryThemesTable.submissionsOpen, true))
    .orderBy(desc(galleryThemesTable.monthKey));
}

export async function getSubmissionEngagement(
  submissionId: string,
  viewerUserId: string | null,
) {
  const [[{ likeCount }], viewerLike, comments] = await Promise.all([
    db
      .select({ likeCount: count() })
      .from(galleryLikesTable)
      .where(eq(galleryLikesTable.submissionId, submissionId)),
    viewerUserId
      ? db
          .select({ submissionId: galleryLikesTable.submissionId })
          .from(galleryLikesTable)
          .where(
            and(
              eq(galleryLikesTable.submissionId, submissionId),
              eq(galleryLikesTable.userId, viewerUserId),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
    db
      .select()
      .from(galleryCommentsTable)
      .where(eq(galleryCommentsTable.submissionId, submissionId))
      .orderBy(asc(galleryCommentsTable.createdAt)),
  ]);

  return {
    likeCount,
    likedByViewer: viewerLike.length > 0,
    comments: comments.map((comment) => ({
      id: comment.id,
      parentId: comment.parentId,
      userId: comment.userId,
      authorName: comment.authorName,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
    })),
  };
}
'''

COMMENTS_ROUTE_TS = r'''import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { galleryCommentsTable, gallerySubmissionsTable } from "@/db/schema";
import { fail } from "@/lib/challenges/http";
import { getCaller } from "@/lib/gallery/admin";
import { isUuid } from "@/lib/gallery/keys";

const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(2, "Comment is too short.")
    .max(1000, "Max 1000 characters."),
  parentId: z.string().uuid("Invalid parent comment.").nullable().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { userId, name } = await getCaller();
  if (!userId) return fail("Sign in to comment.", 401);
  if (!isUuid(id)) return fail("Submission not found.", 404);

  const parsed = commentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid comment.", 400);
  }

  const [submission] = await db
    .select({ id: gallerySubmissionsTable.id })
    .from(gallerySubmissionsTable)
    .where(
      and(
        eq(gallerySubmissionsTable.id, id),
        eq(gallerySubmissionsTable.status, "published"),
      ),
    )
    .limit(1);
  if (!submission) return fail("Submission not found.", 404);

  let resolvedParentId: string | null = null;
  if (parsed.data.parentId) {
    const [parent] = await db
      .select({
        id: galleryCommentsTable.id,
        parentId: galleryCommentsTable.parentId,
      })
      .from(galleryCommentsTable)
      .where(
        and(
          eq(galleryCommentsTable.id, parsed.data.parentId),
          eq(galleryCommentsTable.submissionId, id),
        ),
      )
      .limit(1);
    if (!parent) return fail("Parent comment not found.", 404);
    // Keep threads one level deep for clean readability on desktop and mobile.
    resolvedParentId = parent.parentId ?? parent.id;
  }

  const [created] = await db
    .insert(galleryCommentsTable)
    .values({
      submissionId: id,
      parentId: resolvedParentId,
      userId,
      authorName: name,
      body: parsed.data.body,
    })
    .returning();

  return NextResponse.json(
    {
      id: created.id,
      parentId: created.parentId,
      userId: created.userId,
      authorName: created.authorName,
      body: created.body,
      createdAt: created.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
'''

COMMENTS_SECTION_TSX = r'''"use client";

import { CornerDownRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";

export type GalleryComment = {
  id: string;
  parentId: string | null;
  userId: string | null;
  authorName: string;
  body: string;
  createdAt: string;
};

export default function CommentsSection({
  submissionId,
  initialComments,
  viewerUserId,
  viewerIsAdmin,
}: {
  submissionId: string;
  initialComments: GalleryComment[];
  viewerUserId: string | null;
  viewerIsAdmin: boolean;
}) {
  const pathname = usePathname();
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyingToName, setReplyingToName] = useState<string>("");
  const [replyBody, setReplyBody] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState("");

  const { topLevel, repliesByParent } = useMemo(() => {
    const byId = new Set(comments.map((c) => c.id));
    const roots: GalleryComment[] = [];
    const replyMap = new Map<string, GalleryComment[]>();

    for (const comment of comments) {
      if (comment.parentId && byId.has(comment.parentId)) {
        const list = replyMap.get(comment.parentId) ?? [];
        list.push(comment);
        replyMap.set(comment.parentId, list);
      } else {
        roots.push(comment);
      }
    }

    return { topLevel: roots, repliesByParent: replyMap };
  }, [comments]);

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (body.trim().length < 2 || busy) return;

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/gallery/submissions/${submissionId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not post comment.");
      setComments((current) => [...current, result as GalleryComment]);
      setBody("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not post comment.");
    } finally {
      setBusy(false);
    }
  }

  function startReply(rootCommentId: string, targetAuthorName: string, prefillMention: boolean) {
    setReplyingToId(rootCommentId);
    setReplyingToName(targetAuthorName);
    setReplyError("");
    setReplyBody(prefillMention ? `@${targetAuthorName} ` : "");
  }

  function cancelReply() {
    setReplyingToId(null);
    setReplyingToName("");
    setReplyBody("");
    setReplyError("");
  }

  async function postReply(event: FormEvent<HTMLFormElement>, parentId: string) {
    event.preventDefault();
    if (replyBody.trim().length < 2 || replyBusy) return;

    setReplyBusy(true);
    setReplyError("");
    try {
      const response = await fetch(`/api/gallery/submissions/${submissionId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyBody, parentId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not post reply.");
      setComments((current) => [...current, result as GalleryComment]);
      cancelReply();
    } catch (cause) {
      setReplyError(cause instanceof Error ? cause.message : "Could not post reply.");
    } finally {
      setReplyBusy(false);
    }
  }

  async function deleteComment(commentId: string) {
    setError("");
    try {
      const response = await fetch(
        `/api/gallery/submissions/${submissionId}/comments/${commentId}`,
        { method: "DELETE" },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not delete comment.");
      setComments((current) =>
        current.filter(
          (comment) => comment.id !== commentId && comment.parentId !== commentId,
        ),
      );
      if (replyingToId === commentId) {
        cancelReply();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete comment.");
    }
  }

  return (
    <section className="mt-14 rounded-3xl bg-white p-6 shadow-sm sm:p-8 dark:bg-slate-900">
      <h2 className="text-lg font-semibold tracking-tight">Comments ({comments.length})</h2>

      {viewerUserId ? (
        <form onSubmit={postComment} className="mt-5 space-y-3">
          <label className="sr-only" htmlFor="gallery-comment">Write a comment</label>
          <textarea
            id="gallery-comment"
            rows={3}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={1000}
            placeholder="Ask about CAD workflow, tolerances, or print settings…"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-orange-500 dark:border-slate-700 dark:bg-slate-950"
          />
          {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
          <button
            type="submit"
            disabled={busy || body.trim().length < 2}
            className="rounded-full bg-orange-500 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
          >
            {busy ? "Posting…" : "Post comment"}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          <Link
            href={`/auth/signin?next=${encodeURIComponent(pathname ?? "/gallery")}`}
            className="font-semibold text-orange-500 hover:text-orange-600"
          >
            Sign in
          </Link>{" "}
          to join the conversation.
        </p>
      )}

      {error && !viewerUserId && <p role="alert" className="mt-3 text-xs font-semibold text-rose-600">{error}</p>}

      {comments.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
          No comments yet. Be the first to share feedback.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-slate-100 dark:divide-slate-800">
          {topLevel.map((comment) => {
            const canDelete = viewerIsAdmin || (!!viewerUserId && comment.userId === viewerUserId);
            const replies = repliesByParent.get(comment.id) ?? [];
            const isReplyingHere = replyingToId === comment.id;

            return (
              <li key={comment.id} className="py-5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      {comment.userId ? (
                        <Link href={`/creators/${comment.userId}`} className="text-sm font-semibold hover:text-orange-500">
                          {comment.authorName}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold">{comment.authorName}</span>
                      )}
                      <time dateTime={comment.createdAt} className="text-xs text-slate-400">
                        {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(comment.createdAt))}
                      </time>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {comment.body}
                    </p>
                    {viewerUserId && (
                      <div className="mt-2.5 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => startReply(comment.id, comment.authorName, false)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-orange-500 dark:text-slate-400"
                        >
                          <CornerDownRight size={13} aria-hidden="true" />
                          Reply
                        </button>
                      </div>
                    )}
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void deleteComment(comment.id)}
                      className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      Delete
                    </button>
                  )}
                </div>

                {/* Threaded replies */}
                {replies.length > 0 && (
                  <ul className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4 sm:ml-4 sm:pl-5 dark:border-slate-800">
                    {replies.map((reply) => {
                      const canDeleteReply =
                        viewerIsAdmin || (!!viewerUserId && reply.userId === viewerUserId);
                      return (
                        <li key={reply.id} className="rounded-2xl bg-slate-50/80 p-3.5 dark:bg-slate-950/50">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2">
                                {reply.userId ? (
                                  <Link href={`/creators/${reply.userId}`} className="text-xs font-semibold hover:text-orange-500 sm:text-sm">
                                    {reply.authorName}
                                  </Link>
                                ) : (
                                  <span className="text-xs font-semibold sm:text-sm">{reply.authorName}</span>
                                )}
                                <time dateTime={reply.createdAt} className="text-[11px] text-slate-400">
                                  {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(reply.createdAt))}
                                </time>
                              </div>
                              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                {reply.body}
                              </p>
                              {viewerUserId && (
                                <button
                                  type="button"
                                  onClick={() => startReply(comment.id, reply.authorName, true)}
                                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-orange-500 dark:text-slate-400"
                                >
                                  <CornerDownRight size={12} aria-hidden="true" />
                                  Reply
                                </button>
                              )}
                            </div>
                            {canDeleteReply && (
                              <button
                                type="button"
                                onClick={() => void deleteComment(reply.id)}
                                className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Inline reply composer */}
                {isReplyingHere && viewerUserId && (
                  <form
                    onSubmit={(event) => void postReply(event, comment.id)}
                    className="mt-4 space-y-2.5 border-l-2 border-orange-300 pl-4 sm:ml-4 sm:pl-5 dark:border-orange-500/40"
                  >
                    <label
                      htmlFor={`reply-${comment.id}`}
                      className="block text-xs font-semibold text-slate-500 dark:text-slate-400"
                    >
                      Replying to {replyingToName}
                    </label>
                    <textarea
                      id={`reply-${comment.id}`}
                      rows={2}
                      value={replyBody}
                      onChange={(event) => setReplyBody(event.target.value)}
                      maxLength={1000}
                      autoFocus
                      placeholder={`Write a reply to ${replyingToName}…`}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-orange-500 dark:border-slate-700 dark:bg-slate-950"
                    />
                    {replyError && (
                      <p role="alert" className="text-xs font-semibold text-rose-600">
                        {replyError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={replyBusy || replyBody.trim().length < 2}
                        className="rounded-full bg-orange-500 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
                      >
                        {replyBusy ? "Posting…" : "Post reply"}
                      </button>
                      <button
                        type="button"
                        onClick={cancelReply}
                        className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
'''

SUBMISSION_CARD_TSX = r'''import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export type CardProps = {
  id: string;
  themeSlug: string;
  title: string;
  creatorName: string;
  creatorId: string | null;
  coverUrl: string;
  hasModel: boolean;
  featured: boolean;
  likeCount?: number;
};

export default function SubmissionCard({
  id,
  themeSlug,
  title,
  creatorName,
  creatorId,
  coverUrl,
  hasModel,
  featured,
  likeCount = 0,
}: CardProps) {
  return (
    <article className="group overflow-hidden rounded-3xl bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900">
      <Link href={`/gallery/${themeSlug}/${id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-800">
          {/* unoptimized: images are pre-resized in the browser and served from R2, so we skip paid image optimisation */}
          <Image
            src={coverUrl}
            alt={title}
            fill
            unoptimized
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
          <div className="absolute left-3 top-3 flex gap-2">
            {featured && (
              <span className="rounded-full bg-orange-500 px-2.5 py-1 text-[10px] font-bold text-white">
                Featured
              </span>
            )}
            {hasModel && (
              <span className="rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur">
                3D
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="p-4">
        <Link
          href={`/gallery/${themeSlug}/${id}`}
          className="block truncate font-semibold tracking-tight group-hover:text-orange-500"
        >
          {title}
        </Link>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="min-w-0 truncate">
            by{" "}
            {creatorId ? (
              <Link href={`/creators/${creatorId}`} className="hover:text-orange-500">
                {creatorName}
              </Link>
            ) : (
              creatorName
            )}
          </p>
          <span
            className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-slate-600 dark:text-slate-300"
            aria-label={`${likeCount} ${likeCount === 1 ? "like" : "likes"}`}
          >
            <Heart
              size={13}
              aria-hidden="true"
              className={likeCount > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
            />
            {likeCount}
          </span>
        </div>
      </div>
    </article>
  );
}
'''

GALLERY_PAGE_TSX = r'''import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Headers from "@/app/components/Headers";
import { listThemesWithPreview } from "@/lib/gallery/queries";
import { monthLabel } from "@/lib/gallery/keys";

export const metadata = {
  title: "Community Gallery | Axion Labs",
  description:
    "A public archive of what the Axion Labs community designs every month, grouped by monthly theme.",
};

async function ThemeGrid() {
  // Themes are created in the admin console, so read them at request time
  // instead of baking the gallery into the deployment's static shell.
  await connection();
  const themes = await listThemesWithPreview();
  if (themes.length === 0) {
    return (
      <p className="mt-12 text-sm text-slate-500 dark:text-slate-400">
        No themes yet. Check back soon.
      </p>
    );
  }
  const totalDesigns = themes.reduce((sum, t) => sum + t.count, 0);
  const totalLikes = themes.reduce((sum, t) => sum + t.likeCount, 0);

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
          {totalDesigns} published {totalDesigns === 1 ? "design" : "designs"}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
          <Heart
            size={13}
            aria-hidden="true"
            className={totalLikes > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
          />
          <span className="tabular-nums">{totalLikes}</span>{" "}
          {totalLikes === 1 ? "community like" : "community likes"}
        </span>
        <span className="inline-flex items-center rounded-full bg-orange-500/10 px-3.5 py-1.5 text-orange-600 dark:text-orange-400">
          +25 pts per published design (+15 featured bonus)
        </span>
      </div>

      <div id="themes" className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {themes.map((t) => (
          <Link
            key={t.id}
            href={`/gallery/${t.slug}`}
            className="group overflow-hidden rounded-3xl bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-800">
              {t.thumbnailUrl ? (
                <Image
                  src={t.thumbnailUrl}
                  alt={`${t.title} theme thumbnail`}
                  fill
                  unoptimized
                  sizes="33vw"
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
              ) : t.covers.length === 0 ? (
                <div className="grid h-full w-full place-items-center text-xs font-semibold text-slate-500">
                  No entries yet
                </div>
              ) : (
                <div className="grid h-full grid-cols-2 grid-rows-2 gap-0.5">
                  {t.covers.map((url, i) => (
                    <div
                      key={url}
                      className={`relative overflow-hidden ${t.covers.length === 1 ? "col-span-2 row-span-2" : t.covers.length === 3 && i === 0 ? "row-span-2" : ""}`}
                    >
                      <Image
                        src={url}
                        alt=""
                        fill
                        unoptimized
                        sizes="33vw"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-orange-500">
                {monthLabel(t.monthKey)}
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight group-hover:text-orange-500">
                {t.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <p>
                  {t.count} {t.count === 1 ? "design" : "designs"}
                  {t.submissionsOpen && " · open for submissions"}
                </p>
                <span
                  className="inline-flex items-center gap-1 font-semibold tabular-nums text-slate-600 dark:text-slate-300"
                  aria-label={`${t.likeCount} ${t.likeCount === 1 ? "like" : "likes"}`}
                >
                  <Heart
                    size={13}
                    aria-hidden="true"
                    className={t.likeCount > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
                  />
                  {t.likeCount}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

export default function GalleryPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Community gallery
            </h1>
            <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
              Every month the community tackles a new theme. Browse the designs,
              spin the 3D models and meet the people behind them.
            </p>
          </div>
          <Link
            href="/gallery/submit"
            className="rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Submit your design
          </Link>
        </div>
        <Suspense
          fallback={
            <div className="mt-12 grid animate-pulse gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 rounded-3xl bg-white dark:bg-slate-900"
                />
              ))}
            </div>
          }
        >
          <ThemeGrid />
        </Suspense>
      </div>
    </main>
  );
}
'''

GALLERY_THEME_PAGE_TSX = r'''import { Heart } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Headers from "@/app/components/Headers";
import SubmissionCard from "@/app/components/gallery/SubmissionCard";
import { monthLabel } from "@/lib/gallery/keys";
import {
  getAdjacentThemes,
  getThemeBySlug,
  listThemeSubmissions,
} from "@/lib/gallery/queries";

async function ThemeContent({
  params,
}: {
  params: Promise<{ themeSlug: string }>;
}) {
  const { themeSlug } = await params;
  const theme = await getThemeBySlug(themeSlug);
  if (!theme) notFound();
  const [submissions, { older, newer }] = await Promise.all([
    listThemeSubmissions(theme.id),
    getAdjacentThemes(theme.monthKey),
  ]);
  const totalLikes = submissions.reduce((sum, s) => sum + s.likeCount, 0);

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/gallery"
        className="text-sm font-semibold text-slate-500 hover:text-orange-500 dark:text-slate-400"
      >
        ← All themes
      </Link>
      <p className="mt-4 text-xs font-bold uppercase tracking-wide text-orange-500">
        {monthLabel(theme.monthKey)}
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
        {theme.title}
      </h1>
      <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
        {theme.description}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
          {submissions.length} {submissions.length === 1 ? "design" : "designs"}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 shadow-sm dark:bg-slate-900">
          <Heart
            size={13}
            aria-hidden="true"
            className={totalLikes > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
          />
          <span className="tabular-nums">{totalLikes}</span>{" "}
          {totalLikes === 1 ? "like" : "likes"}
        </span>
      </div>
      {theme.submissionsOpen && (
        <Link
          href="/gallery/submit"
          className="mt-5 inline-flex rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          Submit to this theme
        </Link>
      )}

      {submissions.length === 0 ? (
        <p className="mt-12 text-sm text-slate-500 dark:text-slate-400">
          No designs have been published for this theme yet.
        </p>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {submissions.map((s) => (
            <SubmissionCard key={s.id} themeSlug={theme.slug} {...s} />
          ))}
        </div>
      )}

      <nav className="mt-14 flex justify-between text-sm font-semibold">
        {older ? (
          <Link
            href={`/gallery/${older.slug}`}
            className="hover:text-orange-500"
          >
            ← {monthLabel(older.monthKey)}
          </Link>
        ) : (
          <span />
        )}
        {newer ? (
          <Link
            href={`/gallery/${newer.slug}`}
            className="hover:text-orange-500"
          >
            {monthLabel(newer.monthKey)} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

export default function ThemePage({
  params,
}: {
  params: Promise<{ themeSlug: string }>;
}) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-7xl animate-pulse px-6 pt-12">
            <div className="h-full rounded-3xl bg-white dark:bg-slate-900" />
          </div>
        }
      >
        <ThemeContent params={params} />
      </Suspense>
    </main>
  );
}
'''

CHALLENGES_PAGE_TSX = r'''import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import Headers from "@/app/components/Headers";
import {
  ChallengesWelcomePopup,
  InfoPopover,
} from "@/app/components/challenges/ChallengeExplainer";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import {
  formatElapsed,
  GALLERY_FEATURED_BONUS_POINTS,
  GALLERY_SUBMISSION_POINTS,
} from "@/lib/challenges/leaderboard";

export const metadata = {
  title: "Modelling Challenges | Axion Labs",
  description:
    "Model a part to a target mass as fast as you can and climb the leaderboard.",
};

const difficultyStyle: Record<string, string> = {
  beginner: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  intermediate: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  advanced: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
};

async function ChallengeList() {
  await connection();

  const [challenges, global] = await Promise.all([
    db
      .select()
      .from(challengesTable)
      .where(eq(challengesTable.isActive, true))
      .orderBy(asc(challengesTable.createdAt)),
    getGlobalLeaderboard("all"),
  ]);

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="grid gap-5 sm:grid-cols-2">
        {challenges.length === 0 && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No challenges are live yet. Check back soon.
          </p>
        )}
        {challenges.map((c) => (
          <Link
            key={c.id}
            href={`/challenges/${c.slug}`}
            className="group rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900"
          >
            <span
              className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold capitalize ${difficultyStyle[c.difficulty] ?? difficultyStyle.beginner}`}
            >
              {c.difficulty}
            </span>
            <h2 className="mt-4 text-lg font-semibold tracking-tight group-hover:text-orange-500">
              {c.title}
            </h2>
            <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
              {c.description}
            </p>
            <p className="mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {c.material} ·{" "}
              {c.randomiseTarget
                ? "random target"
                : `${Number(c.targetMassG)} g`}{" "}
              · ±{Number(c.tolerancePct)}%
            </p>
          </Link>
        ))}
      </div>

      <aside className="h-fit rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold tracking-tight">Overall standings</h2>
          <InfoPopover
            label="Explain overall standings points"
            title="Combined points breakdown"
            body={`Challenge ranks earn 100 pts (1st), 80 (2nd), 65 (3rd), tapering to 5 pts. Every published gallery submission also earns +${GALLERY_SUBMISSION_POINTS} pts (+${GALLERY_FEATURED_BONUS_POINTS} bonus if featured), including past submissions.`}
            align="right"
          />
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Challenges (100 / 80 / 65…) + Gallery (+{GALLERY_SUBMISSION_POINTS} pts
          per published design, +{GALLERY_FEATURED_BONUS_POINTS} featured).
        </p>
        {global.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No results yet.
          </p>
        ) : (
          <ol className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {global.slice(0, 10).map((entry) => {
              const userId = entry.participantKey.startsWith("u:")
                ? entry.participantKey.slice(2)
                : null;
              const breakdownParts: string[] = [];
              if (entry.challengesCompleted > 0) {
                breakdownParts.push(
                  `${formatElapsed(entry.totalElapsedMs)} · ${entry.challengesCompleted} ch`,
                );
              }
              if (entry.gallerySubmissions > 0) {
                breakdownParts.push(
                  `${entry.gallerySubmissions} ${entry.gallerySubmissions === 1 ? "design" : "designs"}`,
                );
              }

              return (
                <li
                  key={entry.participantKey}
                  className="flex items-center gap-3 py-2.5"
                >
                  <span className="w-7 text-center font-mono text-sm font-bold text-orange-500">
                    {entry.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {userId ? (
                      <Link href={`/creators/${userId}`} className="hover:text-orange-500">
                        {entry.displayName}
                      </Link>
                    ) : (
                      entry.displayName
                    )}
                    {entry.isGuest && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                        Guest
                      </span>
                    )}
                  </span>
                  <span className="text-right text-sm font-bold tabular-nums">
                    {entry.points} pts
                    {breakdownParts.length > 0 && (
                      <span className="block font-mono text-[10px] font-normal text-slate-500">
                        {breakdownParts.join(" · ")}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </aside>
    </div>
  );
}

function ListLoading() {
  return (
    <div className="mt-10 grid animate-pulse gap-8 lg:grid-cols-[1fr_360px]">
      <div className="grid gap-5 sm:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-44 rounded-3xl bg-white dark:bg-slate-900"
          />
        ))}
      </div>
      <div className="h-80 rounded-3xl bg-white dark:bg-slate-900" />
    </div>
  );
}

export default function ChallengesPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Modelling challenges
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
          Model a part to a target mass as fast as you can. Your screen is
          recorded and timed by our server, and the fastest verified times top
          the leaderboard. Sign in to compete and record your times on the
          leaderboard.
        </p>
        <ChallengesWelcomePopup />
        <Suspense fallback={<ListLoading />}>
          <ChallengeList />
        </Suspense>
      </div>
    </main>
  );
}
'''

CHALLENGE_SLUG_PAGE_TSX = r'''import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import Headers from "@/app/components/Headers";
import ChallengeAttempt from "@/app/components/challenges/ChallengeAttempt";
import ChallengeDrawing from "@/app/components/challenges/ChallengeDrawing";
import { InfoPopover } from "@/app/components/challenges/ChallengeExplainer";
import LeaderboardTable from "@/app/components/challenges/LeaderboardTable";
import { getChallengeLeaderboard } from "@/lib/challenges/queries";
import { publicUrl } from "@/lib/gallery/keys";

async function ChallengeContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(
      and(eq(challengesTable.slug, slug), eq(challengesTable.isActive, true)),
    )
    .limit(1);
  if (!challenge) notFound();

  const entries = await getChallengeLeaderboard(challenge.id, "all");

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/challenges"
        className="text-sm font-semibold text-slate-500 hover:text-orange-500 dark:text-slate-400"
      >
        ← All challenges
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
        {challenge.title}
      </h1>
      <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
        {challenge.description}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
        <span className="capitalize">
          {challenge.difficulty} · {challenge.material} · density{" "}
          {Number(challenge.densityGCm3)} g/cm³
        </span>
        <InfoPopover
          label="Explain material density calculation"
          title="Mass = Volume × Density"
          body={`Set your CAD units to millimetres and export a closed (watertight) STL. We compute volume in cm³ and multiply by ${Number(challenge.densityGCm3)} g/cm³ to check if you hit within ±${Number(challenge.tolerancePct)}% of target mass.`}
        />
      </div>

      <ChallengeDrawing
        title={challenge.title}
        slug={challenge.slug}
        material={challenge.material}
        drawingUrl={challenge.drawingSvgKey ? publicUrl(challenge.drawingSvgKey) : undefined}
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
        <ChallengeAttempt
          slug={challenge.slug}
          material={challenge.material}
          targetMassG={Number(challenge.targetMassG)}
          tolerancePct={Number(challenge.tolerancePct)}
          randomiseTarget={challenge.randomiseTarget}
        />
        <LeaderboardTable slug={challenge.slug} initialEntries={entries} />
      </div>
    </div>
  );
}

export default function ChallengePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-7xl animate-pulse px-6 pt-12">
            <div className="h-full rounded-3xl bg-white dark:bg-slate-900" />
          </div>
        }
      >
        <ChallengeContent params={params} />
      </Suspense>
    </main>
  );
}
'''

LEADERBOARD_TABLE_TSX = r'''"use client";

import { useState } from "react";
import Link from "next/link";
import { InfoPopover } from "./ChallengeExplainer";
import type { LeaderboardEntry, LeaderboardPeriod } from "@/lib/challenges/leaderboard";

export default function LeaderboardTable({
  slug,
  initialEntries,
}: {
  slug: string;
  initialEntries: LeaderboardEntry[];
}) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("all");
  const [monthEntries, setMonthEntries] = useState<LeaderboardEntry[]>(initialEntries);
  const [loading, setLoading] = useState(false);

  const entries = period === "all" ? initialEntries : monthEntries;

  async function choose(next: LeaderboardPeriod) {
    if (next === period) return;
    setPeriod(next);
    if (next === "all") return;
    setLoading(true);
    try {
      const res = await fetch(`/api/challenges/${slug}/leaderboard?period=${next}`);
      if (res.ok) setMonthEntries((await res.json()).entries);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <h2 className="font-semibold tracking-tight">Leaderboard</h2>
          <InfoPopover
            label="Explain challenge leaderboard rules"
            title="How rankings are decided"
            body="Ranked by fastest verified server time. Only each builder's personal best counts. Equal times tie on rank and break by earliest submission, then smallest mass error."
          />
        </div>
        <div className="flex rounded-full bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          {(["all", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => choose(value)}
              className={`rounded-full px-3 py-1.5 transition ${
                period === value
                  ? "bg-orange-500 text-white"
                  : "text-slate-600 hover:text-orange-500 dark:text-slate-300"
              }`}
            >
              {value === "all" ? "All time" : "This month"}
            </button>
          ))}
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No verified times yet. Be the first on the board.
        </p>
      ) : (
        <ol className={`divide-y divide-slate-100 dark:divide-slate-800 ${loading ? "opacity-50" : ""}`}>
          {entries.map((entry) => {
            const userId = entry.participantKey.startsWith("u:")
              ? entry.participantKey.slice(2)
              : null;
            return (
              <li key={entry.attemptId} className="flex items-center gap-4 py-3">
                <span className="w-8 text-center font-mono text-sm font-bold text-orange-500">
                  {entry.rank}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {userId ? (
                      <Link href={`/creators/${userId}`} className="hover:text-orange-500">
                        {entry.displayName}
                      </Link>
                    ) : entry.displayName}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{entry.massErrorPct.toFixed(2)}% off target</span>
                    {entry.isGuest && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                        Guest
                      </span>
                    )}
                    {entry.reviewed && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                        Reviewed
                        <InfoPopover
                          label="Explain Reviewed badge"
                          title="Moderator reviewed"
                          body="An Axion Labs moderator manually checked this attempt's screen recording and approved the run."
                          align="right"
                        />
                      </span>
                    )}
                  </p>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums">{entry.formattedTime}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
'''

COMMUNITY_QUERIES_TS = r'''import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable, challengesTable, gallerySubmissionsTable, galleryThemesTable } from "@/db/schema";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import { monthLabel, publicUrl } from "@/lib/gallery/keys";
import { listThemesWithPreview } from "@/lib/gallery/queries";

export type LandingCommunityData = {
  leaders: {
    rank: number;
    displayName: string;
    points: number;
    challengesCompleted: number;
    gallerySubmissions: number;
    userId: string | null;
  }[];
  challenges: {
    id: string;
    slug: string;
    title: string;
    description: string;
    difficulty: string;
    material: string;
    targetMassG: string;
    drawingUrl: string | null;
  }[];
  themes: {
    id: string;
    slug: string;
    title: string;
    description: string;
    monthLabel: string;
    submissionsOpen: boolean;
    count: number;
    likeCount: number;
    thumbnailUrl: string | null;
    covers: string[];
  }[];
  events: {
    id: string;
    type: "theme" | "challenge" | "activity";
    badge: string;
    title: string;
    subtitle: string;
    href: string;
  }[];
};

export async function getLandingCommunityData(): Promise<LandingCommunityData> {
  const [themes, standings, activeChallenges, recentVerified] = await Promise.all([
    listThemesWithPreview(),
    getGlobalLeaderboard("all"),
    db.select().from(challengesTable).where(eq(challengesTable.isActive, true)).orderBy(desc(challengesTable.createdAt)).limit(6),
    db.select({ id: attemptsTable.id, displayName: attemptsTable.displayName, challengeTitle: challengesTable.title, challengeSlug: challengesTable.slug })
      .from(attemptsTable).innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(and(eq(attemptsTable.status, "verified"), eq(attemptsTable.massValid, true)))
      .orderBy(desc(attemptsTable.submittedAt)).limit(3),
  ]);
  const formattedThemes = themes.slice(0, 6).map((t) => ({
    id: t.id,
    slug: t.slug,
    title: t.title,
    description: t.description,
    monthLabel: monthLabel(t.monthKey),
    submissionsOpen: t.submissionsOpen,
    count: t.count,
    likeCount: t.likeCount,
    thumbnailUrl: t.thumbnailUrl ?? t.covers[0] ?? null,
    covers: t.covers,
  }));
  const formattedChallenges = activeChallenges.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    description: c.description,
    difficulty: c.difficulty,
    material: c.material,
    targetMassG: c.targetMassG,
    drawingUrl: c.drawingSvgKey ? publicUrl(c.drawingSvgKey) : null,
  }));
  const events: LandingCommunityData["events"] = [
    ...formattedThemes.filter((t) => t.submissionsOpen).slice(0, 2).map((t) => ({
      id: `theme-${t.id}`,
      type: "theme" as const,
      badge: "Submissions Open",
      title: `${t.monthLabel}: ${t.title}`,
      subtitle: `${t.count} published ${t.count === 1 ? "entry" : "entries"} · Share your render or 3D model`,
      href: `/gallery/${t.slug}`,
    })),
    ...formattedChallenges.slice(0, 2).map((c) => ({
      id: `challenge-${c.id}`,
      type: "challenge" as const,
      badge: "Live CAD Sprint",
      title: c.title,
      subtitle: `${c.difficulty} · ${c.material} · Target ${Number(c.targetMassG).toFixed(0)} g`,
      href: `/challenges/${c.slug}`,
    })),
    ...recentVerified.map((run) => ({
      id: `run-${run.id}`,
      type: "activity" as const,
      badge: "Verified Run",
      title: `${run.displayName} completed ${run.challengeTitle}`,
      subtitle: "Verified mass & screen recording",
      href: `/challenges/${run.challengeSlug}`,
    })),
  ];
  return {
    leaders: standings.slice(0, 8).map((entry) => ({
      rank: entry.rank,
      displayName: entry.displayName,
      points: entry.points,
      challengesCompleted: entry.challengesCompleted,
      gallerySubmissions: entry.gallerySubmissions,
      userId: entry.participantKey.startsWith("u:") ? entry.participantKey.slice(2) : null,
    })),
    challenges: formattedChallenges,
    themes: formattedThemes,
    events,
  };
}

export type CommunitySummary = {
  leaders: { rank: number; displayName: string; points: number; userId: string | null }[];
  featured: {
    id: string;
    title: string;
    creatorName: string;
    userId: string | null;
    coverUrl: string;
    href: string;
  } | null;
  theme: {
    title: string;
    monthLabel: string;
    count: number;
    submissionsOpen: boolean;
    href: string;
  } | null;
};

export async function getCommunitySummary(): Promise<CommunitySummary> {
  const [themes, standings, featuredRows] = await Promise.all([
    listThemesWithPreview(),
    getGlobalLeaderboard("all"),
    db
      .select({
        id: gallerySubmissionsTable.id,
        title: gallerySubmissionsTable.title,
        creatorName: gallerySubmissionsTable.creatorName,
        userId: gallerySubmissionsTable.userId,
        imageKeys: gallerySubmissionsTable.imageKeys,
        themeSlug: galleryThemesTable.slug,
      })
      .from(gallerySubmissionsTable)
      .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
      .where(eq(gallerySubmissionsTable.status, "published"))
      .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt))
      .limit(1),
  ]);

  const activeTheme = themes.find((theme) => theme.submissionsOpen) ?? null;
  const featured = featuredRows[0] ?? null;

  return {
    leaders: standings.slice(0, 3).map((entry) => ({
      rank: entry.rank,
      displayName: entry.displayName,
      points: entry.points,
      userId: entry.participantKey.startsWith("u:")
        ? entry.participantKey.slice(2)
        : null,
    })),
    featured: featured
      ? {
          id: featured.id,
          title: featured.title,
          creatorName: featured.creatorName,
          userId: featured.userId,
          coverUrl: publicUrl(featured.imageKeys[0]),
          href: `/gallery/${featured.themeSlug}/${featured.id}`,
        }
      : null,
    theme: activeTheme
      ? {
          title: activeTheme.title,
          monthLabel: monthLabel(activeTheme.monthKey),
          count: activeTheme.count,
          submissionsOpen: activeTheme.submissionsOpen,
          href: `/gallery/${activeTheme.slug}`,
        }
      : null,
  };
}
'''

COMMUNITY_SECTION_TSX = r'''import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getLandingCommunityData } from "@/lib/community/queries";

export default async function CommunitySection() {
  await connection();
  const { leaders, challenges, themes, events } =
    await getLandingCommunityData();

  return (
    <>
      {/* 1. LIVE LEADERBOARD & EVENT BOARD */}
      <section id="live" className="bg-white px-6 py-24 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
            Happening now
          </p>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Live community pulse
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Real-time CAD challenge standings, open design prompts, and
                verified builds from engineers across Axion Labs.
              </p>
            </div>
            <Link
              href="/challenges"
              className="text-sm font-semibold text-orange-500 hover:text-orange-600"
            >
              Full standings ↗
            </Link>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Live Leaderboard */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                  <h3 className="text-lg font-semibold tracking-tight">
                    Global Leaderboard
                  </h3>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  Challenges + Gallery points
                </span>
              </div>

              {leaders.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  No verified runs or published designs yet. Join a challenge or
                  submit to the gallery to claim #1.
                </p>
              ) : (
                <ol className="mt-5 divide-y divide-slate-200/70 dark:divide-slate-800">
                  {leaders.map((leader) => {
                    const details: string[] = [];
                    if (leader.challengesCompleted > 0) {
                      details.push(
                        `${leader.challengesCompleted} challenge${leader.challengesCompleted === 1 ? "" : "s"} verified`,
                      );
                    }
                    if (leader.gallerySubmissions > 0) {
                      details.push(
                        `${leader.gallerySubmissions} gallery ${leader.gallerySubmissions === 1 ? "design" : "designs"}`,
                      );
                    }
                    return (
                      <li
                        key={`${leader.rank}-${leader.displayName}`}
                        className="flex items-center justify-between gap-4 py-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="w-7 font-mono text-sm font-bold text-orange-500">
                            #{leader.rank}
                          </span>
                          <div className="min-w-0">
                            {leader.userId ? (
                              <Link
                                href={`/creators/${leader.userId}`}
                                className="block truncate text-sm font-semibold hover:text-orange-500"
                              >
                                {leader.displayName}
                              </Link>
                            ) : (
                              <span className="block truncate text-sm font-semibold">
                                {leader.displayName}
                              </span>
                            )}
                            <p className="text-xs text-slate-500">
                              {details.join(" · ") || "Community builder"}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-bold tabular-nums">
                          {leader.points} pts
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {/* Event Board */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold tracking-tight">
                  Event &amp; Activity Board
                </h3>
                <span className="rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-bold text-orange-500">
                  Live
                </span>
              </div>

              {events.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  New community events and themes are coming soon.
                </p>
              ) : (
                <ul className="mt-5 space-y-3">
                  {events.map((event) => (
                    <li key={event.id}>
                      <Link
                        href={event.href}
                        className="block rounded-2xl bg-white p-4 transition hover:ring-1 hover:ring-orange-500/50 dark:bg-slate-900"
                      >
                        <span className="inline-block rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-500">
                          {event.badge}
                        </span>
                        <p className="mt-2 text-sm font-semibold">
                          {event.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {event.subtitle}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. FULL-SECTION MODELLING CHALLENGES */}
      <section id="challenges" className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
              Timed CAD sprints
            </p>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Modelling challenges
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
              Read the orthographic drawing, model the part to target mass, and
              submit your STL to climb the global standings.
            </p>
          </div>
          <Link
            href="/challenges"
            className="inline-flex w-fit rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            All challenges ↗
          </Link>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {challenges.map((challenge) => (
            <Link
              key={challenge.id}
              href={`/challenges/${challenge.slug}`}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                {challenge.drawingUrl ? (
                  <Image
                    src={challenge.drawingUrl}
                    alt={`${challenge.title} orthographic drawing`}
                    fill
                    unoptimized
                    sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    className="object-contain p-3 transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="grid h-full place-items-center text-xs font-mono uppercase tracking-widest text-slate-400">
                    CAD Drawing · {challenge.material}
                  </div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-slate-900/80 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
                  {challenge.difficulty}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-6">
                <h3 className="text-lg font-semibold tracking-tight group-hover:text-orange-500">
                  {challenge.title}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {challenge.description}
                </p>
                <div className="mt-auto flex items-center justify-between pt-5 text-xs font-semibold text-slate-500">
                  <span>{challenge.material}</span>
                  <span className="font-mono text-orange-500">
                    Target {Number(challenge.targetMassG).toFixed(0)} g
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. FULL-SECTION MONTHLY GALLERY THEMES */}
      <section
        id="themes"
        className="bg-white px-6 py-24 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
                Community gallery
              </p>
              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Monthly design themes
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Explore renders and interactive 3D models built around each
                month&apos;s prompt. Like, comment, and follow creators.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/gallery/submit"
                className="inline-flex rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Submit your design
              </Link>
              <Link
                href="/gallery"
                className="inline-flex rounded-full border border-slate-200 px-6 py-3 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
              >
                Explore gallery ↗
              </Link>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {themes.map((theme) => (
              <Link
                key={theme.id}
                href={`/gallery/${theme.slug}`}
                className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                  {theme.thumbnailUrl ? (
                    <Image
                      src={theme.thumbnailUrl}
                      alt={theme.title}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-xs font-semibold uppercase tracking-widest text-slate-400">
                      {theme.monthLabel}
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex gap-2">
                    <span className="rounded-full bg-slate-900/80 px-3 py-1 text-[10px] font-bold text-white backdrop-blur">
                      {theme.monthLabel}
                    </span>
                    {theme.submissionsOpen && (
                      <span className="rounded-full bg-orange-500 px-3 py-1 text-[10px] font-bold text-white">
                        Open
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-semibold tracking-tight group-hover:text-orange-500">
                    {theme.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {theme.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-5 text-xs font-semibold text-slate-500">
                    <span>
                      {theme.count} published{" "}
                      {theme.count === 1 ? "entry" : "entries"} →
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-slate-600 dark:text-slate-300">
                      <Heart
                        size={13}
                        aria-hidden="true"
                        className={theme.likeCount > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
                      />
                      {theme.likeCount}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
'''

CREATOR_PAGE_TSX = r'''import Link from "next/link";
import { and, desc, eq, gt, isNotNull, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { db } from "@/db";
import {
  attemptsTable,
  challengesTable,
  gallerySubmissionsTable,
  galleryThemesTable,
  userInNeonAuth,
} from "@/db/schema";
import Headers from "@/app/components/Headers";
import SubmissionCard from "@/app/components/gallery/SubmissionCard";
import { INVALIDATING_FLAGS } from "@/lib/challenges/constants";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import { formatElapsed } from "@/lib/challenges/leaderboard";
import { isUuid } from "@/lib/gallery/keys";
import { getLikeCountsBySubmissionIds, toCard } from "@/lib/gallery/queries";

async function CreatorContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [user] = await db
    .select({ id: userInNeonAuth.id, name: userInNeonAuth.name })
    .from(userInNeonAuth)
    .where(eq(userInNeonAuth.id, id))
    .limit(1);
  if (!user) notFound();

  const [submissions, attemptRows, globalBoard] = await Promise.all([
    db
      .select({ submission: gallerySubmissionsTable, themeSlug: galleryThemesTable.slug })
      .from(gallerySubmissionsTable)
      .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
      .where(
        and(
          eq(gallerySubmissionsTable.userId, id),
          eq(gallerySubmissionsTable.status, "published"),
        ),
      )
      .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt)),
    db
      .select({
        id: attemptsTable.id,
        elapsedMs: attemptsTable.elapsedMs,
        massErrorPct: attemptsTable.massErrorPct,
        flags: attemptsTable.flags,
        reviewStatus: attemptsTable.reviewStatus,
        challengeTitle: challengesTable.title,
        challengeSlug: challengesTable.slug,
      })
      .from(attemptsTable)
      .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(
        and(
          eq(attemptsTable.userId, id),
          eq(attemptsTable.status, "verified"),
          eq(attemptsTable.massValid, true),
          isNotNull(attemptsTable.elapsedMs),
          gt(attemptsTable.elapsedMs, 0),
          ne(attemptsTable.reviewStatus, "rejected"),
          eq(challengesTable.isActive, true),
        ),
      )
      .orderBy(desc(attemptsTable.submittedAt)),
    getGlobalLeaderboard("all"),
  ]);

  const likesMap = await getLikeCountsBySubmissionIds(
    submissions.map(({ submission }) => submission.id),
  );

  const attempts = attemptRows
    .filter((attempt) =>
      attempt.flags.every(
        (flag) => !INVALIDATING_FLAGS.includes(flag.type) || attempt.reviewStatus === "approved",
      ),
    )
    .slice(0, 20);
  const standing = globalBoard.find((entry) => entry.participantKey === `u:${id}`);
  const name = user.name.trim() || "Community member";
  const badges: string[] = [];
  if (standing && standing.rank <= 10) badges.push(`Top ${standing.rank} Builder`);
  if (submissions.some((row) => row.submission.featured)) badges.push("Featured Creator");
  if (submissions.some((row) => Boolean(row.submission.modelKey))) badges.push("3D Maker");
  if (attempts.some((attempt) => attempt.reviewStatus === "approved")) badges.push("Video Verified");

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <div className="rounded-3xl bg-white p-6 shadow-sm sm:p-8 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-5">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-orange-500/10 text-2xl font-bold text-orange-500">
            {name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{name}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {standing
                ? `Global Rank #${standing.rank} · ${standing.points} pts · ${standing.challengesCompleted} challenge${standing.challengesCompleted === 1 ? "" : "s"}`
                : "Axion Labs Community Member"}
              {" · "}
              {submissions.length} published design{submissions.length === 1 ? "" : "s"}
            </p>
            {badges.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {badges.map((badge) => (
                  <span key={badge} className="rounded-full bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-600 dark:text-orange-400">
                    {badge}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Published designs</h2>
        {submissions.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No published gallery designs yet.</p>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {submissions.map(({ submission, themeSlug }) => (
              <SubmissionCard
                key={submission.id}
                themeSlug={themeSlug}
                {...toCard(submission, likesMap.get(submission.id) ?? 0)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-semibold tracking-tight">Verified challenge times</h2>
        {attempts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No verified challenge times yet.</p>
        ) : (
          <div className="mt-5 divide-y divide-slate-100 rounded-3xl bg-white p-5 shadow-sm dark:divide-slate-800 dark:bg-slate-900">
            {attempts.map((attempt) => (
              <div key={attempt.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div>
                  <Link href={`/challenges/${attempt.challengeSlug}`} className="text-sm font-semibold hover:text-orange-500">
                    {attempt.challengeTitle}
                  </Link>
                  {attempt.massErrorPct !== null && (
                    <p className="text-xs text-slate-500">{Number(attempt.massErrorPct).toFixed(2)}% off target</p>
                  )}
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-orange-500">
                  {attempt.elapsedMs !== null ? formatElapsed(attempt.elapsedMs) : "—"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function CreatorPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-7xl animate-pulse px-6 pt-12">
            <div className="h-full rounded-3xl bg-white dark:bg-slate-900" />
          </div>
        }
      >
        <CreatorContent params={params} />
      </Suspense>
    </main>
  );
}
'''

# ---------------------------------------------------------------------------
# 3. SURGICAL PATCHERS FOR EXISTING FILES
# ---------------------------------------------------------------------------


def backup_file(path: Path, *, enabled: bool, dry_run: bool) -> None:
    if not enabled or dry_run or not path.exists():
        return
    backup = path.with_suffix(path.suffix + ".bak")
    if not backup.exists():
        shutil.copy2(path, backup)


def write_managed_file(
    path: Path,
    content: str,
    *,
    dry_run: bool,
    backup: bool,
) -> str:
    if path.exists():
        existing = path.read_text(encoding="utf-8")
        if existing == content:
            return f"UNCHANGED  {path}"
        backup_file(path, enabled=backup, dry_run=dry_run)
        if not dry_run:
            path.write_text(content, encoding="utf-8", newline="\n")
        return f"UPDATED    {path}"

    if not dry_run:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8", newline="\n")
    return f"CREATED    {path}"


def patch_home_page_sticky(repo_dir: Path, *, dry_run: bool, backup: bool) -> str:
    path = repo_dir / "app" / "page.tsx"
    if not path.exists():
        return f"MISSING    {path} (skipped)"

    original = path.read_text(encoding="utf-8")
    if "overflow-x-clip" in original and "overflow-hidden" not in original:
        return f"UNCHANGED  {path} (already sticky-compatible)"

    target = 'className="min-h-screen overflow-hidden bg-slate-100'
    replacement = 'className="min-h-screen overflow-x-clip bg-slate-100'
    if target not in original:
        return f"SKIPPED    {path} (expected <main> overflow-hidden class not found)"

    updated = original.replace(target, replacement, 1)
    backup_file(path, enabled=backup, dry_run=dry_run)
    if not dry_run:
        path.write_text(updated, encoding="utf-8", newline="\n")
    return f"PATCHED    {path} (overflow-hidden -> overflow-x-clip so sticky header works)"


def patch_db_schema_replies(repo_dir: Path, *, dry_run: bool, backup: bool) -> str:
    path = repo_dir / "db" / "schema.ts"
    if not path.exists():
        return f"MISSING    {path} (skipped)"

    original = path.read_text(encoding="utf-8")
    if 'uuid("parent_id")' in original:
        return f"UNCHANGED  {path} (galleryCommentsTable.parentId already present)"

    updated = original

    # 1. Import AnyPgColumn
    if "AnyPgColumn" not in updated:
        import_anchor = '  boolean,\n'
        if import_anchor not in updated:
            return f"SKIPPED    {path} (expected drizzle-orm/pg-core import block not found)"
        updated = updated.replace(
            import_anchor,
            "  type AnyPgColumn,\n  boolean,\n",
            1,
        )

    # 2. Add parentId column + parentIdx to galleryCommentsTable
    old_block = (
        '    submissionId: uuid("submission_id")\n'
        "      .notNull()\n"
        '      .references(() => gallerySubmissionsTable.id, { onDelete: "cascade" }),\n'
        '    userId: uuid("user_id").references(() => userInNeonAuth.id, {\n'
        '      onDelete: "set null",\n'
        "    }),\n"
        '    authorName: text("author_name").notNull(),\n'
        '    body: text("body").notNull(),\n'
        '    createdAt: timestamp("created_at", { withTimezone: true })\n'
        "      .defaultNow()\n"
        "      .notNull(),\n"
        "  },\n"
        "  (table) => ({\n"
        '    submissionIdx: index("gallery_comments_submission_idx").on(\n'
        "      table.submissionId,\n"
        "      table.createdAt,\n"
        "    ),\n"
        "  }),"
    )
    new_block = (
        '    submissionId: uuid("submission_id")\n'
        "      .notNull()\n"
        '      .references(() => gallerySubmissionsTable.id, { onDelete: "cascade" }),\n'
        '    parentId: uuid("parent_id").references(\n'
        '      (): AnyPgColumn => galleryCommentsTable.id,\n'
        '      { onDelete: "cascade" },\n'
        "    ),\n"
        '    userId: uuid("user_id").references(() => userInNeonAuth.id, {\n'
        '      onDelete: "set null",\n'
        "    }),\n"
        '    authorName: text("author_name").notNull(),\n'
        '    body: text("body").notNull(),\n'
        '    createdAt: timestamp("created_at", { withTimezone: true })\n'
        "      .defaultNow()\n"
        "      .notNull(),\n"
        "  },\n"
        "  (table) => ({\n"
        '    submissionIdx: index("gallery_comments_submission_idx").on(\n'
        "      table.submissionId,\n"
        "      table.createdAt,\n"
        "    ),\n"
        '    parentIdx: index("gallery_comments_parent_idx").on(table.parentId),\n'
        "  }),"
    )
    if old_block not in updated:
        return f"SKIPPED    {path} (expected galleryCommentsTable definition not found)"

    updated = updated.replace(old_block, new_block, 1)
    backup_file(path, enabled=backup, dry_run=dry_run)
    if not dry_run:
        path.write_text(updated, encoding="utf-8", newline="\n")
    return f"PATCHED    {path} (added parentId self-reference to galleryCommentsTable)"


def patch_challenge_attempt_explainers(
    repo_dir: Path, *, dry_run: bool, backup: bool
) -> str:
    path = repo_dir / "app" / "components" / "challenges" / "ChallengeAttempt.tsx"
    if not path.exists():
        return f"MISSING    {path} (skipped)"

    original = path.read_text(encoding="utf-8")
    if "InfoPopover" in original:
        return f"UNCHANGED  {path} (explainer popovers already present)"

    updated = original

    # 1. Import InfoPopover
    import_anchor = 'import { formatElapsed } from "@/lib/challenges/leaderboard";\n'
    if import_anchor not in updated:
        return f"SKIPPED    {path} (expected import anchor not found)"
    updated = updated.replace(
        import_anchor,
        f'{import_anchor}import {{ InfoPopover }} from "./ChallengeExplainer";\n',
        1,
    )

    # 2. Add hover/tap explainer on screen recording bullet
    old_screen_li = (
        '<li>You will be asked to share your <b>entire screen</b>. '
        "The attempt is recorded for verification.</li>"
    )
    new_screen_li = (
        "<li>\n"
        "            You will be asked to share your <b>entire screen</b>. The attempt is recorded for verification.{\" \"}\n"
        "            <InfoPopover\n"
        '              label="Explain screen recording"\n'
        '              title="Why entire screen?"\n'
        '              body="We capture 5-second video chunks so moderators can verify original CAD modelling. Recordings stay private—close sensitive tabs before starting."\n'
        "            />\n"
        "          </li>"
    )
    if old_screen_li in updated:
        updated = updated.replace(old_screen_li, new_screen_li, 1)

    # 3. Add hover/tap explainer on Session code label during recording
    old_session_label = (
        '<p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Session code</p>'
    )
    new_session_label = (
        '<p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">\n'
        "              Session code\n"
        "              <InfoPopover\n"
        '                label="Explain session code"\n'
        '                title="Live attempt proof"\n'
        '                body="This unique code ties your screen recording to this server-timed run. Keep this window visible in your recording."\n'
        '                align="right"\n'
        "              />\n"
        "            </p>"
    )
    if old_session_label in updated:
        updated = updated.replace(old_session_label, new_session_label, 1)

    # 4. Add hover/tap explainer on STL submit button area
    old_stl_label = (
        '<label htmlFor="stl" className="text-sm font-semibold">When you are done, export an STL and select it</label>'
    )
    new_stl_label = (
        '<div className="flex items-center gap-1.5">\n'
        '            <label htmlFor="stl" className="text-sm font-semibold">When you are done, export an STL and select it</label>\n'
        "            <InfoPopover\n"
        '              label="Explain STL hash lock"\n'
        '              title="Instant clock stop + SHA-256 lock"\n'
        '              body="When you select your STL we hash it locally. Pressing Submit immediately stops the server clock and verifies your upload matches that exact file."\n'
        "            />\n"
        "          </div>"
    )
    if old_stl_label in updated:
        updated = updated.replace(old_stl_label, new_stl_label, 1)

    backup_file(path, enabled=backup, dry_run=dry_run)
    if not dry_run:
        path.write_text(updated, encoding="utf-8", newline="\n")
    return f"PATCHED    {path} (added challenge explainer popovers)"


def validate_repo(repo_dir: Path) -> None:
    if not (repo_dir / "package.json").exists() or not (repo_dir / "app").is_dir():
        raise SystemExit(
            f"Error: {repo_dir} does not look like the axion_labs Next.js repository "
            "(missing package.json or app/ directory).\n"
            "Run this script from the repo root or pass --repo-dir /path/to/axion_labs."
        )


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Install Axion Labs sticky header, dropdown focus-hide, gallery points, comment replies, challenge explainers, and gallery overview likes."
    )
    parser.add_argument(
        "--repo-dir",
        type=Path,
        default=Path("."),
        help="Path to the axion_labs repository root (default: current directory).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview files to create/update without writing any changes.",
    )
    parser.add_argument(
        "--no-backup",
        action="store_true",
        help="Do not create .bak backup copies before updating existing files.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])
    repo_dir = args.repo_dir.resolve()
    validate_repo(repo_dir)

    backup = not args.no_backup
    mode = "DRY RUN (no files modified)" if args.dry_run else "INSTALLING"
    print(f"[{mode}] Target repo: {repo_dir}\n")

    results: list[str] = []

    managed_files: list[tuple[Path, str]] = [
        # New files
        (
            repo_dir
            / "db"
            / "migrations"
            / "20261221120000_gallery_comment_replies"
            / "migration.sql",
            MIGRATION_SQL,
        ),
        (
            repo_dir / "scripts" / "apply-comment-replies-migration.ts",
            APPLY_MIGRATION_SCRIPT,
        ),
        (
            repo_dir / "app" / "components" / "challenges" / "ChallengeExplainer.tsx",
            CHALLENGE_EXPLAINER_TSX,
        ),
        # Updated files
        (repo_dir / "app" / "components" / "Headers.tsx", HEADERS_TSX),
        (repo_dir / "lib" / "challenges" / "leaderboard.ts", LEADERBOARD_TS),
        (repo_dir / "lib" / "challenges" / "queries.ts", CHALLENGES_QUERIES_TS),
        (repo_dir / "lib" / "challenges" / "leaderboard.test.ts", LEADERBOARD_TEST_TS),
        (repo_dir / "lib" / "gallery" / "queries.ts", GALLERY_QUERIES_TS),
        (
            repo_dir
            / "app"
            / "api"
            / "gallery"
            / "submissions"
            / "[id]"
            / "comments"
            / "route.ts",
            COMMENTS_ROUTE_TS,
        ),
        (
            repo_dir / "app" / "components" / "gallery" / "CommentsSection.tsx",
            COMMENTS_SECTION_TSX,
        ),
        (
            repo_dir / "app" / "components" / "gallery" / "SubmissionCard.tsx",
            SUBMISSION_CARD_TSX,
        ),
        (repo_dir / "app" / "gallery" / "page.tsx", GALLERY_PAGE_TSX),
        (repo_dir / "app" / "gallery" / "[themeSlug]" / "page.tsx", GALLERY_THEME_PAGE_TSX),
        (repo_dir / "app" / "challenges" / "page.tsx", CHALLENGES_PAGE_TSX),
        (
            repo_dir / "app" / "challenges" / "[slug]" / "page.tsx",
            CHALLENGE_SLUG_PAGE_TSX,
        ),
        (
            repo_dir / "app" / "components" / "challenges" / "LeaderboardTable.tsx",
            LEADERBOARD_TABLE_TSX,
        ),
        (repo_dir / "lib" / "community" / "queries.ts", COMMUNITY_QUERIES_TS),
        (
            repo_dir / "app" / "components" / "CommunitySection.tsx",
            COMMUNITY_SECTION_TSX,
        ),
        (repo_dir / "app" / "creators" / "[id]" / "page.tsx", CREATOR_PAGE_TSX),
    ]

    for target_path, content in managed_files:
        results.append(
            write_managed_file(
                target_path,
                content,
                dry_run=args.dry_run,
                backup=backup,
            )
        )

    # Surgical patches
    results.append(patch_home_page_sticky(repo_dir, dry_run=args.dry_run, backup=backup))
    results.append(patch_db_schema_replies(repo_dir, dry_run=args.dry_run, backup=backup))
    results.append(
        patch_challenge_attempt_explainers(repo_dir, dry_run=args.dry_run, backup=backup)
    )

    for line in results:
        print(f"  {line}")

    print("\nNext steps:")
    if args.dry_run:
        print("  Re-run without --dry-run to apply these changes.")
    else:
        print("  1. Apply the DB migration for comment replies:")
        print("       npx tsx scripts/apply-comment-replies-migration.ts")
        print("     (or run `npx drizzle-kit push` / apply db/migrations/20261221120000_gallery_comment_replies/migration.sql)")
        print("  2. Run unit tests & verify build:")
        print("       npm test && npm run lint && npm run build")
        print("  3. Review changes & remove *.bak files once happy:")
        print("       git status && git diff")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
