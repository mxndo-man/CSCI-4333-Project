import Link from "next/link";
import { notFound } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import StatusBadge from "@/components/StatusBadge";
import { requireUser } from "@/server/modules/auth";
import { getOrderDetails } from "@/server/modules/retrieval";
import { ApiError } from "@/server/http";
import { date, money } from "@/lib/format";

export const metadata = { title: "Order details" };

export default async function OrderDetails({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> }) {
  const orderId = Number((await params).id);
  const user = await requireUser(`/orders/${orderId}`);
  const { placed } = await searchParams;
  const o = Number.isInteger(orderId)
    ? await getOrderDetails(orderId, user).catch((e) => { if (e instanceof ApiError) return null; throw e; })
    : null;
  if (!o) notFound();

  return (
    <div className="container-x max-w-4xl py-10">
      <Link href="/orders" className="link text-sm">← All orders</Link>
      {placed && o.status === "placed" && (
        <div role="status" className="mt-4 rounded-xl bg-lime/50 p-5">
          <p className="font-serif text-2xl">Thank you — your order is placed.</p>
          <p className="mt-1 text-sm">A receipt was “sent” to {o.confirmEmail} (simulated). Keep your confirmation number: <b className="font-mono">{String(o.confirmNum)}</b></p>
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Order #{o.orderId} · {date(o.createdAt)}</p>
          <h1 className="h1 font-mono text-3xl sm:text-4xl">{String(o.confirmNum)}</h1>
        </div>
        <StatusBadge status={o.status} />
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-[1.5fr_1fr]">
        <section className="card">
          <h2 className="h2 mb-3 text-xl">Items</h2>
          <ul className="divide-y divide-line text-sm">
            {o.items.map((i: any) => (
              <li key={i.listingId} className="flex justify-between gap-3 py-3">
                <span><Link className="link" href={`/catalogue/${i.watchId}`}>{i.brandName} {i.model}</Link>
                  <span className="block text-xs text-ink/60">{i.watchCondition} · from {i.sellerName}</span></span>
                <span className="font-medium">{money(i.salePrice)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-line pt-3 text-lg font-semibold"><span>Total</span><span>{money(o.total)}</span></div>
        </section>
        <section className="card h-fit text-sm">
          <h2 className="h2 mb-3 text-xl">Ship to</h2>
          <address className="not-italic leading-relaxed">
            {o.shipStreet}<br />{o.shipCity}{o.shipProvince ? `, ${o.shipProvince}` : ""} {o.shipZip}<br />{o.shipCountry}
          </address>
          <p className="mt-3 text-ink/60">Confirmation sent to {o.confirmEmail}</p>
          {o.status === "placed" && o.userId === user.userId && (
            <div className="mt-5">
              <ActionButton url={`/api/orders/${o.orderId}/cancel`} label="Cancel order" className="btn-danger w-full"
                confirm="Cancel this order? The watches go back to their sellers and you are refunded (simulated)." />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
