import { ArrowRight, Box, CreditCard, Wallet } from "lucide-react";
import type { AccountOrder, AccountTab, AccountUser } from "../types";
import { formatNaira, formatDate } from "../utilities";
import Panel from "../shared/Panel";
import StatCard from "../shared/StatCard";
import StatusBadge from "../shared/StatusBadge";
import EmptyState from "../shared/EmptyState";

export default function OverviewTab({
  user,
  orders,
  onNavigate,
}: {
  user: AccountUser;
  orders: AccountOrder[];
  onNavigate: (tab: AccountTab) => void;
}) {
  const paid = orders.filter((order) => order.status.toLowerCase() === "paid");
  const spend = paid.reduce((sum, order) => sum + order.totalKobo, 0);
  const latest = orders.slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total orders"
          value={String(orders.length)}
          icon={<Box size={19} />}
        />
        <StatCard
          label="Successful payments"
          value={String(paid.length)}
          icon={<CreditCard size={19} />}
        />
        <StatCard
          label="Total paid"
          value={formatNaira(spend)}
          icon={<Wallet size={19} />}
        />
      </div>
      <Panel
        title="Recent orders"
        description={`A quick look at your latest activity, ${user.name || "there"}.`}
        action={
          <button
            type="button"
            onClick={() => onNavigate("orders")}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-bold text-orange-500 transition hover:bg-orange-500/10"
          >
            All orders <ArrowRight size={14} />
          </button>
        }
      >
        {latest.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {latest.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {order.productTitle}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(order.createdAt)} · Qty {order.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <p className="text-sm font-semibold tabular-nums">
                    {formatNaira(order.totalKobo)}
                  </p>
                  <StatusBadge status={order.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No orders yet"
            description="When you place an order from the model store, it will appear here."
          />
        )}
      </Panel>
    </div>
  );
}
