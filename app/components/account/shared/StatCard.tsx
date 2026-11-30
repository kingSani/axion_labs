import type { ReactNode } from "react";

export default function StatCard({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-orange-500">{icon}</div><p className="mt-5 text-sm text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p></div>;
}
