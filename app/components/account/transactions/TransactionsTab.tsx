import { formatDate, formatNaira } from "../utilities";
import type { AccountOrder } from "../types";
import Panel from "../shared/Panel";
import EmptyState from "../shared/EmptyState";

export default function TransactionsTab({ orders }: { orders: AccountOrder[] }) {
  const transactions = orders.filter((order) => order.status.toLowerCase() === "paid");
  return <Panel title="Transactions" description="Successful payments associated with your orders.">
    {transactions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="text-xs text-slate-400"><tr><th className="pb-3 font-medium">Payment</th><th className="pb-3 font-medium">Date paid</th><th className="pb-3 font-medium">Channel</th><th className="pb-3 text-right font-medium">Amount</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">{transactions.map((item) => <tr key={item.id}><td className="py-4"><p className="font-semibold">{item.productTitle}</p><p className="mt-1 text-xs text-slate-400">{item.paystackReference || "Reference unavailable"}</p></td><td className="py-4 text-slate-500">{formatDate(item.paidAt)}</td><td className="py-4 capitalize text-slate-500">{item.paymentChannel || "Paystack"}</td><td className="py-4 text-right font-semibold">{formatNaira(item.totalKobo)}</td></tr>)}</tbody></table></div> : <EmptyState title="No transactions yet" description="Only successfully paid orders appear in this payment history." />}
  </Panel>;
}
