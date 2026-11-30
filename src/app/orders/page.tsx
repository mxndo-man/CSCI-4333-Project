import Link from "next/link";
import Empty from "@/components/Empty";
import StatusBadge from "@/components/StatusBadge";
import { requireUser } from "@/server/modules/auth";
import { getOrders } from "@/server/modules/retrieval";
import { date, money } from "@/lib/format";

export const metadata = { title: "Order history" };

export default async function Orders() {
  const user = await requireUser("/orders");
  const orders = await getOrders(user.userId);
  return (
    <div className="container-x py-10">
      <p className="eyebrow">Purchases</p>
      <h1 className="h1">Order history</h1>
      <div className="mt-8">
        {orders.length === 0 ? <Empty title="No orders yet." href="/marketplace" cta="Start shopping" /> : (
          <div className="overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-xs uppercase tracking-wide text-ink/70">
                <tr><th className="p-3">Confirmation #</th><th className="p-3">Date</th><th className="p-3">Items</th><th className="p-3">Total</th><th className="p-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((o) => (
                  <tr key={o.orderId}>
                    <td className="p-3"><Link className="link font-mono" href={`/orders/${o.orderId}`}>{String(o.confirmNum)}</Link></td>
                    <td className="p-3">{date(o.createdAt)}</td>
                    <td className="p-3">{o.itemCount}</td>
                    <td className="p-3">{money(o.total)}</td>
                    <td className="p-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
