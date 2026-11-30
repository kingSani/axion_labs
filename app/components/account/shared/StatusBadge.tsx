import { readableStatus } from "../utilities";

export default function StatusBadge({ status }: { status: string }) {
  const paid = status.toLowerCase() === "paid";
  const failed = status.toLowerCase().includes("failed") || status.toLowerCase() === "cancelled";
  return <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold ${paid ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : failed ? "bg-rose-500/10 text-rose-600 dark:text-rose-400" : "bg-amber-500/10 text-amber-700 dark:text-amber-400"}`}>{readableStatus(status)}</span>;
}
