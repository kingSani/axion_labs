"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Box,
  CreditCard,
  Images,
  LayoutDashboard,
  LogOut,
  Settings,
  Trophy,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import type {
  AccountAttempt,
  AccountCommunityStats,
  AccountOrder,
  AccountSubmission,
  AccountTab,
  AccountUser,
} from "./types";
import OverviewTab from "./overview/OverviewTab";
import ChallengesTab from "./challenges/ChallengesTab";
import GalleryTab from "./gallery/GalleryTab";
import OrdersTab from "./orders/OrdersTab";
import TransactionsTab from "./transactions/TransactionsTab";
import SettingsTab from "./settings/SettingsTab";

const nav: { id: AccountTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "challenges", label: "Challenges", icon: Trophy },
  { id: "gallery", label: "Gallery", icon: Images },
  { id: "orders", label: "Orders", icon: Box },
  { id: "transactions", label: "Transactions", icon: CreditCard },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function AccountDashboard({
  user,
  orders,
  attempts,
  submissions,
  communityStats,
}: {
  user: AccountUser;
  orders: AccountOrder[];
  attempts: AccountAttempt[];
  submissions: AccountSubmission[];
  communityStats: AccountCommunityStats;
}) {
  const [tab, setTab] = useState<AccountTab>("overview");
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  async function signOut() {
    setSigningOut(true);
    try {
      const { error } = await authClient.signOut();
      if (error) throw error;
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Unable to sign out:", error);
      setSigningOut(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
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
            href="/"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-orange-500 dark:text-slate-300"
          >
            <ArrowLeft size={16} /> Back to home
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:gap-8 sm:px-8 sm:py-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:py-12">
        <aside className="space-y-4 sm:space-y-6">
          <div className="rounded-3xl bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-900">
            <div className="flex items-center gap-3.5 lg:block">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500/10 text-base font-bold text-orange-500 sm:h-12 sm:w-12 sm:text-lg">
                {(user.name || user.email).slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 lg:mt-4">
                <p className="truncate font-semibold">
                  {user.name || "Axion customer"}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
            </div>
          </div>

          <nav
            aria-label="Account sections"
            className="flex gap-1.5 overflow-x-auto touch-pan-x rounded-2xl bg-white p-1.5 shadow-sm sm:gap-2 sm:rounded-3xl sm:p-2 lg:flex-col dark:bg-slate-900"
          >
            {nav.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition sm:gap-3 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm ${
                  tab === id
                    ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon size={17} /> {label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:border-orange-500 hover:text-orange-500 disabled:opacity-50 lg:justify-start lg:border-transparent lg:bg-transparent lg:text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 lg:dark:bg-transparent lg:dark:text-slate-400"
          >
            <LogOut size={17} /> {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </aside>

        <section className="min-w-0">
          <div className="mb-6 sm:mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-500">
              Your workspace
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">
              {tab === "overview"
                ? "Account overview"
                : nav.find((item) => item.id === tab)?.label}
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Track your challenges, gallery submissions, orders, and account
              preferences.
            </p>
          </div>
          {tab === "overview" && (
            <OverviewTab
              user={user}
              orders={orders}
              attempts={attempts}
              submissions={submissions}
              communityStats={communityStats}
              onNavigate={setTab}
            />
          )}
          {tab === "challenges" && (
            <ChallengesTab attempts={attempts} stats={communityStats} />
          )}
          {tab === "gallery" && <GalleryTab submissions={submissions} />}
          {tab === "orders" && <OrdersTab orders={orders} />}
          {tab === "transactions" && <TransactionsTab orders={orders} />}
          {tab === "settings" && <SettingsTab user={user} />}
        </section>
      </div>
    </main>
  );
}
