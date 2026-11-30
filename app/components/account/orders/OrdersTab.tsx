import { formatDate, formatNaira } from "../utilities";
import type { AccountOrder } from "../types";
import Panel from "../shared/Panel";
import EmptyState from "../shared/EmptyState";
import StatusBadge from "../shared/StatusBadge";

export default function OrdersTab({ orders }: { orders: AccountOrder[] }) {
  return (
    <Panel
      title="Your orders"
      description="Every order you've placed through the Axion model store."
    >
      {orders.length ? (
        <div className="space-y-3">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{order.productTitle}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(order.createdAt)} · Order #
                    {order.id.slice(0, 8)}
                  </p>
                </div>
                <StatusBadge status={order.status} />
              </div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-400">Configuration</p>
                  <p className="mt-1">
                    {order.material} · {order.color}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Quantity / scale</p>
                  <p className="mt-1 tabular-nums">
                    {order.quantity} · {order.scalePercent}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Order total</p>
                  <p className="mt-1 font-semibold tabular-nums">
                    {formatNaira(order.totalKobo)}
                  </p>
                </div>
              </div>
              {order.paystackReference && (
                <p className="mt-3 break-all text-[11px] text-slate-400">
                  Payment reference: {order.paystackReference}
                </p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No orders found"
          description="Your order history will appear here after your first checkout."
        />
      )}
    </Panel>
  );
}
